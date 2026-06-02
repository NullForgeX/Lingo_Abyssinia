import type { StandardErrorCode } from '@lingo/contracts';

export class AppError extends Error {
  readonly code: StandardErrorCode;
  readonly statusCode: number;
  readonly details?: unknown;

  constructor(
    message: string,
    options: {
      code: StandardErrorCode;
      statusCode: number;
      details?: unknown;
    },
  ) {
    super(message);
    this.code = options.code;
    this.statusCode = options.statusCode;
    this.details = options.details;
  }
}

