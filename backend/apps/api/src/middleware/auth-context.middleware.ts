import type { NextFunction, Request, Response } from 'express';

import { createApiEnv } from '@lingo/config';
import { SessionModel, UserModel } from '@lingo/database';

import { verifyAccessToken } from '../lib/auth/jwt.js';
import { revokeUserSessions } from '../modules/auth/services/auth.data-access.js';

export async function attachAuthContext(
  request: Request,
  _response: Response,
  next: NextFunction,
) {
  request.auth = null;

  const accessToken = request.cookies?.lingo_access_token;

  if (!accessToken) {
    return next();
  }

  try {
    const env = createApiEnv(process.env);
    const payload = verifyAccessToken(accessToken, env.JWT_ACCESS_SECRET);
    const [session, user] = await Promise.all([
      SessionModel.findOne({
        _id: payload.sid,
        userId: payload.sub,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      }).lean(),
      UserModel.findById(payload.sub).lean(),
    ]);

    if (!session || !user) {
      return next();
    }

    if (user.status === 'suspended') {
      await revokeUserSessions(String(user._id), 'user_suspended');
      return next();
    }

    request.auth = {
      userId: String(user._id),
      sessionId: String(session._id),
      email: user.email,
      displayName: user.displayName ?? null,
      avatarUrl: user.avatarUrl ?? null,
      role: user.role,
      status: user.status,
      isAuthenticated: true,
    };
  } catch {
    request.auth = null;
  }

  return next();
}
