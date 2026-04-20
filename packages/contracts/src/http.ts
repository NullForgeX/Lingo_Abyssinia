import { z } from 'zod';

export const StandardErrorCodeSchema = z.enum([
  'validation_error',
  'unauthorized',
  'forbidden',
  'conflict',
  'not_found',
  'rate_limited',
  'internal_error',
]);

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
  totalPages: z.number().int().positive(),
});

export const ApiErrorSchema = z.object({
  code: StandardErrorCodeSchema,
  message: z.string(),
  details: z.unknown().optional(),
  requestId: z.string().optional(),
});

export function createSuccessEnvelopeSchema<TData extends z.ZodTypeAny>(data: TData) {
  return z.object({
    success: z.literal(true),
    data,
    meta: z.record(z.string(), z.unknown()).optional(),
  });
}

export const ApiFailureEnvelopeSchema = z.object({
  success: z.literal(false),
  error: ApiErrorSchema,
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
