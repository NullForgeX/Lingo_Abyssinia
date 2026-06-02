import { compare, hash } from 'bcryptjs';

import { createApiEnv } from '@lingo/config';
import type { AccountSession, SessionRevokeReason, SessionStatus } from '@lingo/contracts';
import {
  AuthTokenModel,
  AuditLogModel,
  LanguageModel,
  SessionModel,
  UserModel,
} from '@lingo/database';
import { createLogger } from '@lingo/logger';

import { AppError } from '../../../lib/http/app-error.js';
import {
  buildAuthenticatedSessionPayload,
  toCurrentUser,
  toUserProfile,
} from '../../../lib/auth/current-user.js';
import { signAccessToken } from '../../../lib/auth/jwt.js';
import { createOpaqueToken, hashToken } from '../../../lib/auth/tokens.js';
import {
  findSessionByRefreshTokenHash,
  revokeSessionById,
  revokeUserSessions,
} from './auth.data-access.js';

type AuthRequestMetadata = {
  ipAddress: string | null;
  requestId: string;
  userAgent: string | null;
};

type AuthSessionResult = {
  accessToken: string;
  payload: ReturnType<typeof buildAuthenticatedSessionPayload>;
  refreshToken: string;
  sessionId: string;
};

type RegisterInput = {
  displayName?: string;
  email: string;
  password: string;
};

type LoginInput = {
  email: string;
  password: string;
};

type PasswordResetConfirmInput = {
  newPassword: string;
  token: string;
};

type PasswordChangeInput = {
  currentPassword: string;
  newPassword: string;
};

type ProfileUpdateInput = {
  avatarAltText?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  dailyLearningGoalMinutes?: number | null;
  displayName?: string | null;
  preferredLanguageId?: string | null;
  timezone?: string | null;
};

const logger = createLogger('api.auth');

type SessionSource = {
  _id: { toString(): string } | string;
  createdAt: Date;
  updatedAt: Date;
  userAgent?: string | null;
  ipAddress?: string | null;
  lastUsedAt?: Date | null;
  expiresAt: Date;
  revokedAt?: Date | null;
  revokeReason?: SessionRevokeReason | null;
};

function getEnv() {
  return createApiEnv(process.env);
}

function invalidCredentialsError() {
  return new AppError('Invalid email or password.', {
    code: 'unauthorized',
    statusCode: 401,
  });
}

function suspendedUserError() {
  return new AppError('This account is suspended.', {
    code: 'forbidden',
    statusCode: 403,
  });
}

function toIsoString(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

function getSessionStatus(session: SessionSource, now = new Date()): SessionStatus {
  if (session.revokedAt) {
    return 'revoked';
  }

  if (session.expiresAt <= now) {
    return 'expired';
  }

  return 'active';
}

function toAccountSession(
  session: SessionSource,
  currentSessionId: string,
  now = new Date(),
): AccountSession {
  return {
    id: String(session._id),
    isCurrent: String(session._id) === currentSessionId,
    status: getSessionStatus(session, now),
    userAgent: session.userAgent ?? null,
    ipAddress: session.ipAddress ?? null,
    lastUsedAt: toIsoString(session.lastUsedAt),
    expiresAt: session.expiresAt.toISOString(),
    revokedAt: toIsoString(session.revokedAt),
    revokeReason: session.revokeReason ?? null,
    createdAt: session.createdAt.toISOString(),
    updatedAt: session.updatedAt.toISOString(),
  };
}

function invalidResetTokenError() {
  return new AppError('Password reset token is invalid or expired.', {
    code: 'validation_error',
    statusCode: 400,
  });
}

async function writeAuditLog(input: {
  action: string;
  actorUserId?: string | null;
  metadata?: Record<string, unknown>;
  targetId?: string | null;
  targetType?: 'auth_token' | 'session' | 'user' | null;
}) {
  await AuditLogModel.create({
    actorUserId: input.actorUserId ?? null,
    action: input.action,
    targetType: input.targetType ?? null,
    targetId: input.targetId ?? null,
    metadata: input.metadata ?? null,
  });
}

async function createSessionForUser(
  user: {
    _id: { toString(): string } | string;
    avatarUrl?: string | null;
    displayName?: string | null;
    email: string;
    role: 'learner' | 'content_manager' | 'system_admin';
    status: 'active' | 'suspended';
  },
  metadata: AuthRequestMetadata,
) {
  const env = getEnv();
  const refreshToken = createOpaqueToken();
  const refreshTokenHash = hashToken(refreshToken, env.JWT_REFRESH_SECRET);
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60_000);
  const session = await SessionModel.create({
    userId: user._id,
    refreshTokenHash,
    userAgent: metadata.userAgent,
    ipAddress: metadata.ipAddress,
    lastUsedAt: new Date(),
    expiresAt,
  });
  const currentUser = toCurrentUser(user);
  const payload = buildAuthenticatedSessionPayload(currentUser);
  const accessToken = signAccessToken(
    {
      sub: currentUser.id,
      sid: String(session._id),
      role: currentUser.role,
      status: currentUser.status,
    },
    env.JWT_ACCESS_SECRET,
    env.ACCESS_TOKEN_TTL_MINUTES,
  );

  return {
    accessToken,
    payload,
    refreshToken,
    sessionId: String(session._id),
  } satisfies AuthSessionResult;
}

export async function registerUser(
  input: RegisterInput,
  metadata: AuthRequestMetadata,
) {
  const env = getEnv();
  const existingUser = await UserModel.findOne({
    email: input.email,
  })
    .select('_id')
    .lean();

  if (existingUser) {
    throw new AppError('An account with this email already exists.', {
      code: 'conflict',
      statusCode: 409,
    });
  }

  const user = await UserModel.create({
    email: input.email,
    passwordHash: await hash(input.password, env.BCRYPT_SALT_ROUNDS),
    displayName: input.displayName?.trim() || null,
    role: 'learner',
    status: 'active',
  });
  const session = await createSessionForUser(user, metadata);

  await writeAuditLog({
    action: 'auth.registration',
    actorUserId: String(user._id),
    targetType: 'user',
    targetId: String(user._id),
    metadata: {
      requestId: metadata.requestId,
    },
  });

  return session;
}

export async function loginUser(input: LoginInput, metadata: AuthRequestMetadata) {
  const user = await UserModel.findOne({
    email: input.email,
  }).select('+passwordHash');

  if (!user) {
    await writeAuditLog({
      action: 'auth.login.failure',
      metadata: {
        email: input.email,
        requestId: metadata.requestId,
        reason: 'user_not_found',
      },
    });
    throw new AppError("The user doesn't exist", {
      code: 'not_found',
      statusCode: 404,
    });
  }

  if (!user.passwordHash || !(await compare(input.password, user.passwordHash))) {
    await writeAuditLog({
      action: 'auth.login.failure',
      metadata: {
        email: input.email,
        requestId: metadata.requestId,
      },
    });
    throw invalidCredentialsError();
  }

  if (user.status === 'suspended') {
    await writeAuditLog({
      action: 'auth.login.failure',
      actorUserId: String(user._id),
      targetType: 'user',
      targetId: String(user._id),
      metadata: {
        reason: 'suspended',
        requestId: metadata.requestId,
      },
    });
    throw suspendedUserError();
  }

  user.lastLoginAt = new Date();
  await user.save();

  const session = await createSessionForUser(user, metadata);

  await writeAuditLog({
    action: 'auth.login.success',
    actorUserId: String(user._id),
    targetType: 'session',
    targetId: session.sessionId,
    metadata: {
      requestId: metadata.requestId,
    },
  });

  return session;
}

export async function refreshUserSession(refreshToken: string, metadata: AuthRequestMetadata) {
  const env = getEnv();
  const refreshTokenHash = hashToken(refreshToken, env.JWT_REFRESH_SECRET);
  const session = await findSessionByRefreshTokenHash(refreshTokenHash);

  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    throw new AppError('Session refresh is not available.', {
      code: 'unauthorized',
      statusCode: 401,
    });
  }

  const user = await UserModel.findById(session.userId);

  if (!user) {
    throw new AppError('Session refresh is not available.', {
      code: 'unauthorized',
      statusCode: 401,
    });
  }

  if (user.status === 'suspended') {
    await revokeUserSessions(String(user._id), 'user_suspended');
    throw suspendedUserError();
  }

  const rotatedRefreshToken = createOpaqueToken();
  session.refreshTokenHash = hashToken(rotatedRefreshToken, env.JWT_REFRESH_SECRET);
  session.lastUsedAt = new Date();
  session.expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60_000);
  await session.save();

  const currentUser = toCurrentUser(user);
  const payload = buildAuthenticatedSessionPayload(currentUser);
  const accessToken = signAccessToken(
    {
      sub: currentUser.id,
      sid: String(session._id),
      role: currentUser.role,
      status: currentUser.status,
    },
    env.JWT_ACCESS_SECRET,
    env.ACCESS_TOKEN_TTL_MINUTES,
  );

  await writeAuditLog({
    action: 'auth.refresh',
    actorUserId: String(user._id),
    targetType: 'session',
    targetId: String(session._id),
    metadata: {
      requestId: metadata.requestId,
    },
  });

  return {
    accessToken,
    refreshToken: rotatedRefreshToken,
    payload,
    sessionId: String(session._id),
  } satisfies AuthSessionResult;
}

export async function logoutUser(input: {
  actorUserId?: string | null;
  refreshToken?: string | null;
  requestId: string;
  sessionId?: string | null;
}) {
  let sessionId = input.sessionId ?? null;

  if (!sessionId && input.refreshToken) {
    const session = await findSessionByRefreshTokenHash(
      hashToken(input.refreshToken, getEnv().JWT_REFRESH_SECRET),
    );
    sessionId = session ? String(session._id) : null;
  }

  if (sessionId) {
    await revokeSessionById(sessionId, 'logout', input.actorUserId ?? null);
    await writeAuditLog({
      action: 'auth.logout',
      actorUserId: input.actorUserId ?? null,
      targetType: 'session',
      targetId: sessionId,
      metadata: {
        requestId: input.requestId,
      },
    });
  }
}

export async function getCurrentUser(userId: string) {
  const user = await UserModel.findById(userId).lean();

  if (!user) {
    throw new AppError('Authentication is required.', {
      code: 'unauthorized',
      statusCode: 401,
    });
  }

  return toCurrentUser(user);
}

export async function getUserProfile(userId: string) {
  const user = await UserModel.findById(userId).lean();

  if (!user) {
    throw new AppError('Authentication is required.', {
      code: 'unauthorized',
      statusCode: 401,
    });
  }

  return toUserProfile(user);
}

export async function updateUserProfile(
  userId: string,
  input: ProfileUpdateInput,
  metadata: AuthRequestMetadata,
) {
  const updates: Record<string, unknown> = {};

  if ('displayName' in input) {
    updates.displayName = input.displayName?.trim() || null;
  }
  if ('avatarUrl' in input) {
    updates.avatarUrl = input.avatarUrl?.trim() || null;
  }
  if ('avatarAltText' in input) {
    updates.avatarAltText = input.avatarAltText?.trim() || null;
  }
  if ('bio' in input) {
    updates.bio = input.bio?.trim() || null;
  }
  if ('preferredLanguageId' in input) {
    if (input.preferredLanguageId) {
      const preferredLanguageExists = await LanguageModel.exists({
        _id: input.preferredLanguageId,
        status: 'active',
        deletedAt: null,
      });

      if (!preferredLanguageExists) {
        throw new AppError('Preferred language is not available.', {
          code: 'validation_error',
          statusCode: 400,
        });
      }
    }

    updates.preferredLanguageId = input.preferredLanguageId || null;
  }
  if ('dailyLearningGoalMinutes' in input) {
    updates.dailyLearningGoalMinutes = input.dailyLearningGoalMinutes ?? null;
  }
  if ('timezone' in input) {
    updates.timezone = input.timezone?.trim() || null;
  }

  const user = await UserModel.findByIdAndUpdate(
    userId,
    {
      $set: updates,
    },
    {
      returnDocument: 'after',
      runValidators: true,
    },
  ).lean();

  if (!user) {
    throw new AppError('Authentication is required.', {
      code: 'unauthorized',
      statusCode: 401,
    });
  }

  await writeAuditLog({
    action: 'account.profile.updated',
    actorUserId: userId,
    targetType: 'user',
    targetId: userId,
    metadata: {
      requestId: metadata.requestId,
      updatedFields: Object.keys(updates),
    },
  });

  return toUserProfile(user);
}

export async function changePassword(
  userId: string,
  input: PasswordChangeInput,
  metadata: AuthRequestMetadata,
) {
  const user = await UserModel.findById(userId).select('+passwordHash');

  if (!user) {
    throw new AppError('Authentication is required.', {
      code: 'unauthorized',
      statusCode: 401,
    });
  }

  if (user.status === 'suspended') {
    throw suspendedUserError();
  }

  if (!user.passwordHash || !(await compare(input.currentPassword, user.passwordHash))) {
    throw invalidCredentialsError();
  }

  user.passwordHash = await hash(input.newPassword, getEnv().BCRYPT_SALT_ROUNDS);
  user.passwordChangedAt = new Date();
  await user.save();
  await revokeUserSessions(String(user._id), 'password_changed');

  await writeAuditLog({
    action: 'account.password.changed',
    actorUserId: String(user._id),
    targetType: 'user',
    targetId: String(user._id),
    metadata: {
      requestId: metadata.requestId,
    },
  });
}

export async function listUserSessions(userId: string, currentSessionId: string) {
  const sessions = await SessionModel.find({ userId })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  const now = new Date();

  return {
    items: sessions.map((session) => toAccountSession(session, currentSessionId, now)),
  };
}

export async function revokeOwnedSession(
  userId: string,
  sessionId: string,
  currentSessionId: string,
  metadata: AuthRequestMetadata,
) {
  const session = await SessionModel.findOne({
    _id: sessionId,
    userId,
  });

  if (!session) {
    throw new AppError('Session was not found.', {
      code: 'not_found',
      statusCode: 404,
    });
  }

  if (!session.revokedAt) {
    session.revokedAt = new Date();
    session.revokedByUserId = userId;
    session.revokeReason = 'logout';
    await session.save();
  }

  await writeAuditLog({
    action: 'account.session.revoked',
    actorUserId: userId,
    targetType: 'session',
    targetId: sessionId,
    metadata: {
      requestId: metadata.requestId,
      isCurrentSession: sessionId === currentSessionId,
    },
  });

  return {
    revoked: true as const,
  };
}

export async function revokeOtherUserSessions(
  userId: string,
  currentSessionId: string,
  metadata: AuthRequestMetadata,
) {
  const result = await SessionModel.updateMany(
    {
      userId,
      _id: { $ne: currentSessionId },
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        revokedAt: new Date(),
        revokedByUserId: userId,
        revokeReason: 'logout',
      },
    },
  );

  await writeAuditLog({
    action: 'account.sessions.revoked_other',
    actorUserId: userId,
    targetType: 'user',
    targetId: userId,
    metadata: {
      requestId: metadata.requestId,
      currentSessionId,
      revokedCount: result.modifiedCount,
    },
  });

  return {
    revokedCount: result.modifiedCount,
  };
}

export async function requestPasswordReset(email: string, metadata: AuthRequestMetadata) {
  const env = getEnv();
  const user = await UserModel.findOne({
    email,
    status: 'active',
  }).lean();

  if (!user) {
    return;
  }

  const rawToken = createOpaqueToken();
  const tokenHash = hashToken(rawToken, env.JWT_REFRESH_SECRET);

  await AuthTokenModel.create({
    userId: user._id,
    type: 'password_reset',
    tokenHash,
    expiresAt: new Date(Date.now() + env.PASSWORD_RESET_TOKEN_TTL_MINUTES * 60_000),
    createdFromIp: metadata.ipAddress,
  });

  await writeAuditLog({
    action: 'auth.password_reset.requested',
    actorUserId: String(user._id),
    targetType: 'user',
    targetId: String(user._id),
    metadata: {
      requestId: metadata.requestId,
    },
  });

  if (env.NODE_ENV !== 'production') {
    logger.info('Password reset token issued for development use', {
      requestId: metadata.requestId,
      userId: String(user._id),
      passwordResetToken: rawToken,
    });
  }
}

export async function confirmPasswordReset(
  input: PasswordResetConfirmInput,
  metadata: AuthRequestMetadata,
) {
  const tokenHash = hashToken(input.token, getEnv().JWT_REFRESH_SECRET);
  const authToken = await AuthTokenModel.findOne({
    type: 'password_reset',
    tokenHash,
    usedAt: null,
    expiresAt: {
      $gt: new Date(),
    },
  });

  if (!authToken) {
    throw invalidResetTokenError();
  }

  const user = await UserModel.findById(authToken.userId).select('+passwordHash');

  if (!user) {
    throw invalidResetTokenError();
  }

  if (user.status === 'suspended') {
    throw suspendedUserError();
  }

  const env = getEnv();
  user.passwordHash = await hash(input.newPassword, env.BCRYPT_SALT_ROUNDS);
  user.passwordChangedAt = new Date();
  await user.save();

  authToken.usedAt = new Date();
  await authToken.save();
  await revokeUserSessions(String(user._id), 'password_changed');

  await writeAuditLog({
    action: 'auth.password_reset.completed',
    actorUserId: String(user._id),
    targetType: 'auth_token',
    targetId: String(authToken._id),
    metadata: {
      requestId: metadata.requestId,
    },
  });
}
