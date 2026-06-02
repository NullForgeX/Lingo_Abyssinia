import { Router, type Router as ExpressRouter } from 'express';

import { createApiEnv } from '@lingo/config';
import {
  LoginRequestSchema,
  LogoutResponseSchema,
  PasswordChangeRequestSchema,
  PasswordChangeResponseSchema,
  OtherSessionsRevocationResponseSchema,
  PasswordResetConfirmRequestSchema,
  PasswordResetConfirmResponseSchema,
  PasswordResetRequestResponseSchema,
  PasswordResetRequestSchema,
  RegisterRequestSchema,
  SessionRevocationResponseSchema,
  UserProfileUpdateRequestSchema,
  userRoles,
} from '@lingo/contracts';

import { AppError } from '../../../lib/http/app-error.js';
import { clearAuthCookies, setAuthCookies } from '../../../lib/auth/cookies.js';
import { parseObjectIdParam } from '../../../lib/http/object-id.js';
import { createRateLimiter } from '../../../lib/http/rate-limit.js';
import { sendSuccess } from '../../../lib/http/response.js';
import { validateRequest } from '../../../middleware/validate.middleware.js';
import { requireRole } from '../../../middleware/require-role.middleware.js';
import {
  changePassword,
  confirmPasswordReset,
  getCurrentUser,
  getUserProfile,
  listUserSessions,
  loginUser,
  logoutUser,
  refreshUserSession,
  registerUser,
  revokeOtherUserSessions,
  revokeOwnedSession,
  requestPasswordReset,
  updateUserProfile,
} from '../services/auth.service.js';

export const authRouter: ExpressRouter = Router();

const registerLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 10,
});
const loginLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 10,
});
const passwordResetRequestLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 5,
});
const passwordResetConfirmLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 5,
});
const passwordChangeLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 5,
});

type RequestMetadata = {
  ipAddress: string | null;
  requestId: string;
  userAgent: string | null;
};

function getRequestMetadata(request: RequestMetadata) {
  return {
    ipAddress: request.ipAddress,
    requestId: request.requestId,
    userAgent: request.userAgent,
  };
}

authRouter.post(
  '/register',
  registerLimiter,
  validateRequest(RegisterRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const result = await registerUser(request.body, getRequestMetadata({
        ipAddress: request.ip ?? null,
        requestId: request.requestContext.requestId,
        userAgent: request.get('user-agent') ?? null,
      }));
      const env = createApiEnv(process.env);

      setAuthCookies(response, env, result);

      return sendSuccess(response, result.payload, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

authRouter.post(
  '/login',
  loginLimiter,
  validateRequest(LoginRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const result = await loginUser(request.body, getRequestMetadata({
        ipAddress: request.ip ?? null,
        requestId: request.requestContext.requestId,
        userAgent: request.get('user-agent') ?? null,
      }));
      const env = createApiEnv(process.env);

      setAuthCookies(response, env, result);

      return sendSuccess(response, result.payload, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

authRouter.post('/refresh', async (request, response, next) => {
  try {
    const refreshToken = request.cookies?.lingo_refresh_token;

    if (!refreshToken) {
      throw new AppError('Session refresh is not available.', {
        code: 'unauthorized',
        statusCode: 401,
      });
    }

    const result = await refreshUserSession(refreshToken, getRequestMetadata({
      ipAddress: request.ip ?? null,
      requestId: request.requestContext.requestId,
      userAgent: request.get('user-agent') ?? null,
    }));
    const env = createApiEnv(process.env);

    setAuthCookies(response, env, result);

    return sendSuccess(response, result.payload, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

authRouter.post('/logout', async (request, response, next) => {
  try {
    await logoutUser({
      actorUserId: request.auth?.userId ?? null,
      refreshToken: request.cookies?.lingo_refresh_token ?? null,
      requestId: request.requestContext.requestId,
      sessionId: request.auth?.sessionId ?? null,
    });

    clearAuthCookies(response, createApiEnv(process.env));

    return sendSuccess(response, LogoutResponseSchema.parse({
      loggedOut: true,
    }));
  } catch (error) {
    return next(error);
  }
});

authRouter.get('/me', requireRole([...userRoles]), async (request, response, next) => {
  try {
    const currentUser = await getCurrentUser(request.auth!.userId);

    return sendSuccess(response, currentUser, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

authRouter.get('/profile', requireRole([...userRoles]), async (request, response, next) => {
  try {
    const profile = await getUserProfile(request.auth!.userId);

    return sendSuccess(response, profile, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

authRouter.patch(
  '/profile',
  requireRole([...userRoles]),
  validateRequest(UserProfileUpdateRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const profile = await updateUserProfile(
        request.auth!.userId,
        request.body,
        getRequestMetadata({
          ipAddress: request.ip ?? null,
          requestId: request.requestContext.requestId,
          userAgent: request.get('user-agent') ?? null,
        }),
      );

      return sendSuccess(response, profile, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

authRouter.post(
  '/password/change',
  passwordChangeLimiter,
  requireRole([...userRoles]),
  validateRequest(PasswordChangeRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      await changePassword(
        request.auth!.userId,
        request.body,
        getRequestMetadata({
          ipAddress: request.ip ?? null,
          requestId: request.requestContext.requestId,
          userAgent: request.get('user-agent') ?? null,
        }),
      );

      clearAuthCookies(response, createApiEnv(process.env));

      return sendSuccess(response, PasswordChangeResponseSchema.parse({
        changed: true,
      }));
    } catch (error) {
      return next(error);
    }
  },
);

authRouter.get('/sessions', requireRole([...userRoles]), async (request, response, next) => {
  try {
    const sessions = await listUserSessions(request.auth!.userId, request.auth!.sessionId);

    return sendSuccess(response, sessions, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

authRouter.delete('/sessions/others', requireRole([...userRoles]), async (request, response, next) => {
  try {
    const result = await revokeOtherUserSessions(
      request.auth!.userId,
      request.auth!.sessionId,
      getRequestMetadata({
        ipAddress: request.ip ?? null,
        requestId: request.requestContext.requestId,
        userAgent: request.get('user-agent') ?? null,
      }),
    );

    return sendSuccess(response, OtherSessionsRevocationResponseSchema.parse(result), {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

authRouter.delete('/sessions/:sessionId', requireRole([...userRoles]), async (request, response, next) => {
  try {
    const sessionId = parseObjectIdParam(request.params, 'sessionId');
    const result = await revokeOwnedSession(
      request.auth!.userId,
      sessionId,
      request.auth!.sessionId,
      getRequestMetadata({
        ipAddress: request.ip ?? null,
        requestId: request.requestContext.requestId,
        userAgent: request.get('user-agent') ?? null,
      }),
    );

    if (sessionId === request.auth!.sessionId) {
      clearAuthCookies(response, createApiEnv(process.env));
    }

    return sendSuccess(response, SessionRevocationResponseSchema.parse(result), {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

authRouter.post(
  '/password-reset/request',
  passwordResetRequestLimiter,
  validateRequest(PasswordResetRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      await requestPasswordReset(request.body.email, getRequestMetadata({
        ipAddress: request.ip ?? null,
        requestId: request.requestContext.requestId,
        userAgent: request.get('user-agent') ?? null,
      }));

      return sendSuccess(response, PasswordResetRequestResponseSchema.parse({
        accepted: true,
      }));
    } catch (error) {
      return next(error);
    }
  },
);

authRouter.post(
  '/password-reset/confirm',
  passwordResetConfirmLimiter,
  validateRequest(PasswordResetConfirmRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      await confirmPasswordReset(request.body, getRequestMetadata({
        ipAddress: request.ip ?? null,
        requestId: request.requestContext.requestId,
        userAgent: request.get('user-agent') ?? null,
      }));

      clearAuthCookies(response, createApiEnv(process.env));

      return sendSuccess(response, PasswordResetConfirmResponseSchema.parse({
        completed: true,
      }));
    } catch (error) {
      return next(error);
    }
  },
);
