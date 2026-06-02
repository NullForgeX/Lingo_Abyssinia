import type { NextFunction, Request, Response } from 'express';

import { createLogger } from '@lingo/logger';

const logger = createLogger('api.requests');

export function requestLogger(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  const startedAt = Date.now();

  response.on('finish', () => {
    logger.info('HTTP request completed', {
      requestId: request.requestContext.requestId,
      method: request.method,
      path: request.originalUrl,
      statusCode: response.statusCode,
      durationMs: Date.now() - startedAt,
      userId: request.auth?.userId ?? null,
      role: request.auth?.role ?? null,
    });
  });

  next();
}

