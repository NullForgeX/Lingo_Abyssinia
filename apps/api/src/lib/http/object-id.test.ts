import { describe, expect, it } from 'vitest';

import { AppError } from './app-error.js';
import { parseObjectId, parseObjectIdParam } from './object-id.js';

describe('ObjectId HTTP helpers', () => {
  it('returns valid ObjectId strings unchanged', () => {
    expect(parseObjectId('6804d0f4f89d4b82ce0f8b01')).toBe(
      '6804d0f4f89d4b82ce0f8b01',
    );
    expect(parseObjectIdParam({ lessonId: '6804d0f4f89d4b82ce0f8b02' }, 'lessonId')).toBe(
      '6804d0f4f89d4b82ce0f8b02',
    );
  });

  it('throws validation errors for invalid ObjectId values', () => {
    expect(() => parseObjectId('bad-id')).toThrow(AppError);

    try {
      parseObjectIdParam({ id: 'bad-id' });
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe('validation_error');
      expect((error as AppError).statusCode).toBe(400);
    }
  });
});
