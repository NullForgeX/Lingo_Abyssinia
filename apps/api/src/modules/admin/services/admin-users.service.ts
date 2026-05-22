import { hash } from 'bcryptjs';

import { createApiEnv } from '@lingo/config';
import type {
  AdminCreateUserRequest,
  AdminUpdateUserRequest,
  AdminUser,
  AdminUserListQuery,
} from '@lingo/contracts';
import { AuditLogModel, LanguageModel, SessionModel, UserModel } from '@lingo/database';

import { toUserProfile } from '../../../lib/auth/current-user.js';
import { AppError } from '../../../lib/http/app-error.js';
import { revokeUserSessions } from '../../auth/services/auth.data-access.js';

type AdminRequestMetadata = {
  requestId: string;
};

type UserSource = {
  _id?: { toString(): string } | string;
  id?: string;
  email: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  avatarAltText?: string | null;
  bio?: string | null;
  preferredLanguageId?: { toString(): string } | string | null;
  dailyLearningGoalMinutes?: number | null;
  timezone?: string | null;
  role: 'learner' | 'content_manager' | 'system_admin';
  status: 'active' | 'suspended';
  suspendedAt?: Date | null;
  suspendedByUserId?: { toString(): string } | string | null;
  suspensionReason?: string | null;
  lastLoginAt?: Date | null;
  passwordChangedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

function toIsoString(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

function toAdminUser(user: UserSource): AdminUser {
  return {
    ...toUserProfile(user),
    suspendedAt: toIsoString(user.suspendedAt),
    suspendedByUserId: user.suspendedByUserId ? String(user.suspendedByUserId) : null,
    suspensionReason: user.suspensionReason ?? null,
    lastLoginAt: toIsoString(user.lastLoginAt),
    passwordChangedAt: toIsoString(user.passwordChangedAt),
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

async function writeAdminAuditLog(input: {
  action: string;
  actorUserId: string;
  targetId: string;
  metadata: AdminRequestMetadata & Record<string, unknown>;
}) {
  await AuditLogModel.create({
    action: input.action,
    actorUserId: input.actorUserId,
    targetType: 'user',
    targetId: input.targetId,
    metadata: input.metadata,
  });
}

function ensureCanMutateTarget(actorUserId: string, targetUserId: string, message: string) {
  if (actorUserId === targetUserId) {
    throw new AppError(message, {
      code: 'forbidden',
      statusCode: 403,
    });
  }
}

async function assertPreferredLanguageAvailable(preferredLanguageId: string | null | undefined) {
  if (!preferredLanguageId) {
    return;
  }

  const preferredLanguageExists = await LanguageModel.exists({
    _id: preferredLanguageId,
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

function buildProfileUpdates(input: AdminUpdateUserRequest) {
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
    updates.preferredLanguageId = input.preferredLanguageId || null;
  }
  if ('dailyLearningGoalMinutes' in input) {
    updates.dailyLearningGoalMinutes = input.dailyLearningGoalMinutes ?? null;
  }
  if ('timezone' in input) {
    updates.timezone = input.timezone?.trim() || null;
  }

  return updates;
}

export async function listAdminUsers(query: AdminUserListQuery) {
  const filter: Record<string, unknown> = {};

  if (query.role) {
    filter.role = query.role;
  }
  if (query.status) {
    filter.status = query.status;
  }
  if (query.search) {
    const pattern = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { email: { $regex: pattern, $options: 'i' } },
      { displayName: { $regex: pattern, $options: 'i' } },
    ];
  }

  const skip = (query.page - 1) * query.pageSize;
  const sortDirection = query.order === 'asc' ? 1 : -1;
  const [items, totalItems] = await Promise.all([
    UserModel.find(filter)
      .sort({ [query.sort]: sortDirection, _id: sortDirection })
      .skip(skip)
      .limit(query.pageSize)
      .lean(),
    UserModel.countDocuments(filter),
  ]);

  return {
    items: items.map(toAdminUser),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
  };
}

export async function getAdminUser(userId: string) {
  const user = await UserModel.findById(userId).lean();

  if (!user) {
    throw new AppError('User was not found.', {
      code: 'not_found',
      statusCode: 404,
    });
  }

  return toAdminUser(user);
}

export async function createAdminUser(
  actorUserId: string,
  input: AdminCreateUserRequest,
  metadata: AdminRequestMetadata,
) {
  const existingUser = await UserModel.findOne({ email: input.email }).lean();

  if (existingUser) {
    throw new AppError('An account with this email already exists.', {
      code: 'conflict',
      statusCode: 409,
    });
  }

  const now = new Date();
  const user = await UserModel.create({
    email: input.email,
    passwordHash: await hash(input.password, createApiEnv(process.env).BCRYPT_SALT_ROUNDS),
    displayName: input.displayName?.trim() || null,
    role: input.role,
    status: input.status,
    suspendedAt: input.status === 'suspended' ? now : null,
    suspendedByUserId: input.status === 'suspended' ? actorUserId : null,
    suspensionReason: input.status === 'suspended'
      ? input.suspensionReason?.trim() || null
      : null,
  });

  await writeAdminAuditLog({
    action: 'admin.user.created',
    actorUserId,
    targetId: String(user._id),
    metadata: {
      requestId: metadata.requestId,
      role: input.role,
      status: input.status,
      suspensionReason: input.status === 'suspended'
        ? input.suspensionReason ?? null
        : null,
    },
  });

  return toAdminUser(user);
}

export async function updateAdminUser(
  actorUserId: string,
  userId: string,
  input: AdminUpdateUserRequest,
  metadata: AdminRequestMetadata,
) {
  await assertPreferredLanguageAvailable(input.preferredLanguageId);

  const updates = buildProfileUpdates(input);
  const roleChangeRequested = 'role' in input;
  const statusChangeRequested = 'status' in input;

  if (roleChangeRequested) {
    ensureCanMutateTarget(actorUserId, userId, 'You cannot change your own role.');
    updates.role = input.role;
  }

  if (statusChangeRequested) {
    ensureCanMutateTarget(actorUserId, userId, 'You cannot change your own account status.');
    updates.status = input.status;
    updates.suspendedAt = input.status === 'suspended' ? new Date() : null;
    updates.suspendedByUserId = input.status === 'suspended' ? actorUserId : null;
    updates.suspensionReason = input.status === 'suspended'
      ? input.suspensionReason?.trim() || null
      : null;
  } else if ('suspensionReason' in input) {
    updates.suspensionReason = input.suspensionReason?.trim() || null;
  }

  const user = await UserModel.findByIdAndUpdate(
    userId,
    { $set: updates },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!user) {
    throw new AppError('User was not found.', {
      code: 'not_found',
      statusCode: 404,
    });
  }

  if (statusChangeRequested && input.status === 'suspended') {
    await revokeUserSessions(userId, 'user_suspended', actorUserId);
  } else if (roleChangeRequested) {
    await revokeUserSessions(userId, 'admin_revoked', actorUserId);
  }

  await writeAdminAuditLog({
    action: 'admin.user.updated',
    actorUserId,
    targetId: userId,
    metadata: {
      requestId: metadata.requestId,
      updatedFields: Object.keys(updates),
    },
  });

  return toAdminUser(user);
}

export async function suspendAdminUser(
  actorUserId: string,
  userId: string,
  reason: string | null | undefined,
  metadata: AdminRequestMetadata,
) {
  ensureCanMutateTarget(actorUserId, userId, 'You cannot suspend your own account.');

  const user = await UserModel.findByIdAndUpdate(
    userId,
    {
      $set: {
        status: 'suspended',
        suspendedAt: new Date(),
        suspendedByUserId: actorUserId,
        suspensionReason: reason?.trim() || null,
      },
    },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!user) {
    throw new AppError('User was not found.', {
      code: 'not_found',
      statusCode: 404,
    });
  }

  await revokeUserSessions(userId, 'user_suspended', actorUserId);
  await writeAdminAuditLog({
    action: 'admin.user.suspended',
    actorUserId,
    targetId: userId,
    metadata: {
      requestId: metadata.requestId,
      reason: reason ?? null,
    },
  });

  return toAdminUser(user);
}

export async function reactivateAdminUser(
  actorUserId: string,
  userId: string,
  metadata: AdminRequestMetadata,
) {
  ensureCanMutateTarget(actorUserId, userId, 'You cannot reactivate your own account.');

  const user = await UserModel.findByIdAndUpdate(
    userId,
    {
      $set: {
        status: 'active',
        suspendedAt: null,
        suspendedByUserId: null,
        suspensionReason: null,
      },
    },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!user) {
    throw new AppError('User was not found.', {
      code: 'not_found',
      statusCode: 404,
    });
  }

  await writeAdminAuditLog({
    action: 'admin.user.reactivated',
    actorUserId,
    targetId: userId,
    metadata: {
      requestId: metadata.requestId,
    },
  });

  return toAdminUser(user);
}

export async function revokeAdminUserSessions(
  actorUserId: string,
  userId: string,
  metadata: AdminRequestMetadata,
) {
  ensureCanMutateTarget(actorUserId, userId, 'You cannot revoke your own sessions from admin user management.');

  const user = await UserModel.exists({ _id: userId });

  if (!user) {
    throw new AppError('User was not found.', {
      code: 'not_found',
      statusCode: 404,
    });
  }

  const result = await SessionModel.updateMany(
    {
      userId,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
        revokedByUserId: actorUserId,
        revokeReason: 'admin_revoked',
      },
    },
  );

  await writeAdminAuditLog({
    action: 'admin.user.sessions_revoked',
    actorUserId,
    targetId: userId,
    metadata: {
      requestId: metadata.requestId,
      revokedCount: result.modifiedCount,
    },
  });

  return {
    revokedCount: result.modifiedCount,
  };
}
