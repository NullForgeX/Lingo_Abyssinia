import { ObjectIdStringSchema } from '@lingo/contracts';

import { AppError } from './app-error.js';

export function parseObjectId(value: unknown, fieldName = 'id') {
  const parsed = ObjectIdStringSchema.safeParse(value);

  if (!parsed.success) {
    throw new AppError(`Invalid ${fieldName}.`, {
      code: 'validation_error',
      statusCode: 400,
      details: parsed.error.flatten(),
    });
  }

  return parsed.data;
}

export function parseObjectIdParam(
  params: Record<string, unknown>,
  fieldName = 'id',
) {
  return parseObjectId(params[fieldName], fieldName);
}
