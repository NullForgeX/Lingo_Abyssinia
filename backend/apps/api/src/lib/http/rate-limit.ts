import rateLimit from 'express-rate-limit';

import { sendFailure } from './response.js';

type RateLimitOptions = {
  max: number;
  windowMs: number;
  message?: string;
};

export function createRateLimiter(options: RateLimitOptions) {
  return rateLimit({
    windowMs: options.windowMs,
    max: options.max,
    skip: () => process.env.NODE_ENV === 'test',
    standardHeaders: true,
    legacyHeaders: false,
    handler: (request, response) =>
      sendFailure(response, 429, {
        code: 'rate_limited',
        message: options.message ?? 'Too many requests. Please try again later.',
        requestId: request.requestContext.requestId,
      }),
  });
}
