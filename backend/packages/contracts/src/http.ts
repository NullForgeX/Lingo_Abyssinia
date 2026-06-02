import { z } from 'zod';

import './openapi.js';

export const StandardErrorCodeSchema = z.enum([
  'validation_error',
  'unauthorized',
  'forbidden',
  'conflict',
  'not_found',
  'rate_limited',
  'internal_error',
]).openapi('StandardErrorCode', {
  description: 'Normalized error code used by the API error envelope.',
  example: 'validation_error',
});

export type StandardErrorCode = z.infer<typeof StandardErrorCodeSchema>;

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
  sort: z.string().optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export const PaginationMetaSchema = z.object({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export const ApiErrorSchema = z.object({
  code: StandardErrorCodeSchema,
  message: z.string().openapi({
    example: 'Request validation failed.',
  }),
  details: z.unknown().optional(),
  requestId: z.string().optional().openapi({
    description: 'Request identifier attached by the API when available.',
    example: '6d5d0cf4-95c8-49cc-bf66-f01f5efa93e8',
  }),
}).openapi('ApiError', {
  description: 'Standard error payload returned by the API.',
});

export const RequestMetadataSchema = z.object({
  requestId: z.string().openapi({
    description: 'Request identifier for correlating logs and API responses.',
    example: '6d5d0cf4-95c8-49cc-bf66-f01f5efa93e8',
  }),
}).openapi('RequestMetadata', {
  description: 'Standard success response metadata.',
});

export function createSuccessEnvelopeSchema<TData extends z.ZodTypeAny>(data: TData) {
  return z.object({
    success: z.literal(true),
    data,
    meta: z.record(z.string(), z.unknown()).optional(),
  });
}

export function createSuccessEnvelopeWithMetaSchema<
  TData extends z.ZodTypeAny,
  TMeta extends z.ZodTypeAny,
>(data: TData, meta: TMeta) {
  return z.object({
    success: z.literal(true),
    data,
    meta,
  });
}

export function createPaginatedListSchema<TItem extends z.ZodTypeAny>(item: TItem) {
  return z.object({
    items: z.array(item),
    pagination: PaginationMetaSchema,
  });
}

export function createPaginatedSuccessEnvelopeSchema<TItem extends z.ZodTypeAny>(item: TItem) {
  return createSuccessEnvelopeSchema(createPaginatedListSchema(item));
}

export const ApiFailureEnvelopeSchema = z.object({
  success: z.literal(false),
  error: ApiErrorSchema,
}).openapi('ApiFailureEnvelope', {
  description: 'Standard failure envelope returned by the API.',
});

export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;
export type PaginationMeta = z.infer<typeof PaginationMetaSchema>;
export type ApiError = z.infer<typeof ApiErrorSchema>;
export type ApiFailureEnvelope = z.infer<typeof ApiFailureEnvelopeSchema>;

export type ApiSuccessEnvelope<T> = {
  success: true;
  data: T;
  meta?: Record<string, unknown>;
};
