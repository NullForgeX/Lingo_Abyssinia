import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';

type ValidationTarget = 'body' | 'query' | 'params';

export function validateRequest<TSchema extends ZodType>(
  schema: TSchema,
  target: ValidationTarget,
) {
  return (request: Request, _response: Response, next: NextFunction) => {
    const parsed = schema.parse(request[target]);
    request[target] = parsed;
    next();
  };
}
