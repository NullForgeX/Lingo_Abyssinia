import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  ApiErrorSchema,
  ApiFailureEnvelopeSchema,
  PaginationMetaSchema,
  PaginationQuerySchema,
  StandardErrorCodeSchema,
  createPaginatedListSchema,
  createPaginatedSuccessEnvelopeSchema,
  createSuccessEnvelopeSchema,
  createSuccessEnvelopeWithMetaSchema,
} from './http.js';

describe('API envelope contract stability', () => {
  it('keeps the standard error codes frozen at the release contract', () => {
    expect(StandardErrorCodeSchema.options).toEqual([
      'validation_error',
      'unauthorized',
      'forbidden',
      'conflict',
      'not_found',
      'rate_limited',
      'internal_error',
    ]);
  });

  it('keeps the failure envelope shape stable', () => {
    const valid = ApiFailureEnvelopeSchema.parse({
      success: false,
      error: {
        code: 'validation_error',
        message: 'Request validation failed.',
        details: { fieldErrors: { email: ['Invalid'] } },
        requestId: '6d5d0cf4-95c8-49cc-bf66-f01f5efa93e8',
      },
    });
    expect(valid.success).toBe(false);
    expect(valid.error.code).toBe('validation_error');

    expect(() =>
      ApiFailureEnvelopeSchema.parse({
        success: true,
        error: { code: 'validation_error', message: 'x' },
      }),
    ).toThrow();
    expect(() =>
      ApiErrorSchema.parse({
        code: 'unsupported_code',
        message: 'x',
      }),
    ).toThrow();
  });

  it('keeps the pagination query and meta shape stable', () => {
    expect(PaginationQuerySchema.parse({})).toEqual({
      page: 1,
      pageSize: 20,
      order: 'desc',
    });
    expect(PaginationQuerySchema.parse({ page: 3, pageSize: 50, order: 'asc' })).toEqual({
      page: 3,
      pageSize: 50,
      order: 'asc',
    });
    expect(() => PaginationQuerySchema.parse({ pageSize: 101 })).toThrow();
    expect(() => PaginationQuerySchema.parse({ page: 0 })).toThrow();
    expect(() => PaginationQuerySchema.parse({ order: 'random' })).toThrow();

    const meta = PaginationMetaSchema.parse({
      page: 1,
      pageSize: 20,
      totalItems: 0,
      totalPages: 0,
    });
    expect(meta).toEqual({ page: 1, pageSize: 20, totalItems: 0, totalPages: 0 });
  });

  it('keeps the success envelope shape stable for non-paginated and paginated responses', () => {
    const dataSchema = z.object({ id: z.string() });
    const envelope = createSuccessEnvelopeSchema(dataSchema).parse({
      success: true,
      data: { id: 'abc' },
    });
    expect(envelope).toEqual({ success: true, data: { id: 'abc' } });

    const envelopeWithMeta = createSuccessEnvelopeWithMetaSchema(
      dataSchema,
      z.object({ requestId: z.string() }),
    ).parse({
      success: true,
      data: { id: 'abc' },
      meta: { requestId: 'request-1' },
    });
    expect(envelopeWithMeta.meta.requestId).toBe('request-1');

    const paginated = createPaginatedSuccessEnvelopeSchema(dataSchema).parse({
      success: true,
      data: {
        items: [{ id: 'abc' }],
        pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 },
      },
    });
    expect(paginated.data.items).toHaveLength(1);
    expect(paginated.data.pagination.totalItems).toBe(1);

    const list = createPaginatedListSchema(dataSchema).parse({
      items: [],
      pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 },
    });
    expect(list.items).toHaveLength(0);
  });
});
