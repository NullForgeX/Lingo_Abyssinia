import type { NextFunction, Request, Response } from 'express';

import { ZodError } from 'zod';

import { createLogger } from '@lingo/logger';

import { AppError } from '../lib/http/app-error.js';
import { sendFailure } from '../lib/http/response.js';

const logger = createLogger('api.errors');

export function errorHandler(
  error: unknown,
  request: Request,
  response: Response,
  _next: NextFunction,
) {
  if (error instanceof ZodError) {
    return sendFailure(response, 400, {
      code: 'validation_error',
      message: 'Request validation failed.',
      details: error.flatten(),
      requestId: request.requestContext.requestId,
    });
  }

  if (error instanceof AppError) {
    return sendFailure(response, error.statusCode, {
      code: error.code,
      message: error.message,
      details: error.details,
      requestId: request.requestContext.requestId,
    });
  }

  logger.error('Unhandled API error', {
    error,
    requestId: request.requestContext.requestId,
    route: request.originalUrl,
  });

  return sendFailure(response, 500, {
    code: 'internal_error',
    message: 'An unexpected error occurred.',
    requestId: request.requestContext.requestId,
  });
}

