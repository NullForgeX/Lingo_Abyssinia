import { z } from 'zod';

import './openapi.js';

import { createSuccessEnvelopeSchema } from './http.js';

export const DatabaseStatusSchema = z.object({
  readyState: z.number().int().openapi({
    example: 1,
  }),
  state: z.string().openapi({
    example: 'connected',
  }),
}).openapi('DatabaseStatus', {
  description: 'Current database readiness details.',
});

export const HealthReportSchema = z.object({
  status: z.literal('ok'),
  timestamp: z.string().datetime().openapi({
    example: '2026-04-20T12:34:56.000Z',
  }),
}).openapi('HealthReport', {
  description: 'Liveness report returned by the API.',
});

export const ReadinessStatusSchema = z
  .enum(['ready', 'degraded', 'not_ready'])
  .openapi('ReadinessStatus', {
    description: 'Operational readiness signal for the API and its critical dependencies.',
    example: 'ready',
  });

export const ReadinessReportSchema = z.object({
  status: ReadinessStatusSchema,
  database: DatabaseStatusSchema,
  timestamp: z.string().datetime().openapi({
    example: '2026-04-20T12:34:56.000Z',
  }),
}).openapi('ReadinessReport', {
  description: 'Readiness report returned by the API.',
});

export const HealthEnvelopeSchema = createSuccessEnvelopeSchema(HealthReportSchema).openapi(
  'HealthEnvelope',
  {
    description: 'Health response envelope.',
  },
);

export const ReadinessEnvelopeSchema = createSuccessEnvelopeSchema(ReadinessReportSchema).openapi(
  'ReadinessEnvelope',
  {
    description: 'Readiness response envelope.',
  },
);
