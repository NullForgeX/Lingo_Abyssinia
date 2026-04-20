import type { NextFunction, Request, Response } from 'express';

import type { UserRole } from '@lingo/contracts';

import { AppError } from '../lib/http/app-error.js';

export function requireRole(roles: UserRole[]) {
  return (request: Request, _response: Response, next: NextFunction) => {
    if (!request.auth?.isAuthenticated) {
      return next(
        new AppError('Authentication is required.', {
          code: 'unauthorized',
          statusCode: 401,
        }),
      );
    }

    if (!roles.includes(request.auth.role)) {
      return next(
        new AppError('You do not have permission to access this resource.', {
          code: 'forbidden',
          statusCode: 403,
        }),
      );
    }

    return next();
  };
}

