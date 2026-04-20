import { Router, type Router as ExpressRouter } from 'express';

import { createApiEnv } from '@lingo/config';
import {
  LoginRequestSchema,
  LogoutResponseSchema,
  PasswordResetConfirmRequestSchema,
  PasswordResetConfirmResponseSchema,
  PasswordResetRequestResponseSchema,
  PasswordResetRequestSchema,
  RegisterRequestSchema,
  userRoles,
} from '@lingo/contracts';

import { AppError } from '../../../lib/http/app-error.js';
import { clearAuthCookies, setAuthCookies } from '../../../lib/auth/cookies.js';
import { createRateLimiter } from '../../../lib/http/rate-limit.js';
import { sendSuccess } from '../../../lib/http/response.js';
import { validateRequest } from '../../../middleware/validate.middleware.js';
import { requireRole } from '../../../middleware/require-role.middleware.js';
import {
  confirmPasswordReset,
  getCurrentUser,
  loginUser,
  logoutUser,
  refreshUserSession,
  registerUser,
  requestPasswordReset,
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
