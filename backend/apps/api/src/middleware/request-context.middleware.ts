import type { NextFunction, Request, Response } from 'express';

export function attachRequestContext(
  request: Request,
  _response: Response,
  next: NextFunction,
) {
  request.requestContext = {
    requestId: request.header('x-request-id') ?? crypto.randomUUID(),
    startedAt: new Date().toISOString(),
    method: request.method,
    path: request.path,
  };

  next();
}

