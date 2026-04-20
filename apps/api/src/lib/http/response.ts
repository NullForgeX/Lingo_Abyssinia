import type { ApiFailureEnvelope, ApiSuccessEnvelope } from '@lingo/contracts';
import type { Response } from 'express';

export function sendSuccess<T>(
  response: Response,
  data: T,
  meta?: Record<string, unknown>,
) {
  const payload: ApiSuccessEnvelope<T> = {
    success: true,
    data,
    ...(meta ? { meta } : {}),
  };

  return response.json(payload);
}

export function sendFailure(
  response: Response,
  statusCode: number,
  error: ApiFailureEnvelope['error'],
) {
  const payload: ApiFailureEnvelope = {
    success: false,
    error,
  };

  return response.status(statusCode).json(payload);
}

