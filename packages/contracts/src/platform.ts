import { z } from 'zod';

import './openapi.js';

import { CurrentUserSchema, dashboardPathByRole } from './auth.js';
import { RequestMetadataSchema, createSuccessEnvelopeWithMetaSchema } from './http.js';

export const AuthBootstrapDataSchema = z.object({
  isAuthenticated: z.boolean(),
  user: CurrentUserSchema.nullable(),
  recommendedDashboard: z.string().openapi({
    example: '/learner',
  }),
  dashboards: z.object({
    learner: z.string().openapi({ example: '/learner' }),
    content_manager: z.string().openapi({ example: '/content-manager' }),
    system_admin: z.string().openapi({ example: '/admin' }),
  }),
}).openapi('AuthBootstrapData', {
  description: 'Session-aware bootstrap payload for initializing clients.',
});

export const AuthBootstrapEnvelopeSchema = createSuccessEnvelopeWithMetaSchema(
  AuthBootstrapDataSchema,
  RequestMetadataSchema,
).openapi('AuthBootstrapEnvelope', {
  description: 'Bootstrap response envelope.',
});
export const AuthSessionDataSchema = AuthBootstrapDataSchema;
export const AuthSessionEnvelopeSchema = createSuccessEnvelopeWithMetaSchema(
  AuthSessionDataSchema,
  RequestMetadataSchema,
).openapi('AuthSessionEnvelope', {
  description: 'Auth session response envelope returned by register, login, and refresh.',
});

export type AuthBootstrapData = z.infer<typeof AuthBootstrapDataSchema>;
export type AuthBootstrapEnvelope = z.infer<typeof AuthBootstrapEnvelopeSchema>;
export type AuthSessionData = z.infer<typeof AuthSessionDataSchema>;
export type AuthSessionEnvelope = z.infer<typeof AuthSessionEnvelopeSchema>;

export const dashboardPaths = dashboardPathByRole;
