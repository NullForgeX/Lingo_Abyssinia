import type { Request, Response } from 'express';

import { sendFailure } from '../lib/http/response.js';

export function notFoundHandler(request: Request, response: Response) {
  return sendFailure(response, 404, {
    code: 'not_found',
    message: `Route not found: ${request.method} ${request.originalUrl}`,
    requestId: request.requestContext.requestId,
  });
}

