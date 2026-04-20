import { z } from 'zod';

import { CurrentUserSchema, dashboardPathByRole } from './auth.js';
import { createSuccessEnvelopeSchema } from './http.js';

export const AuthBootstrapDataSchema = z.object({
  isAuthenticated: z.boolean(),
  user: CurrentUserSchema.nullable(),
  recommendedDashboard: z.string(),
  dashboards: z.object({
    learner: z.string(),
    content_manager: z.string(),
    system_admin: z.string(),
  }),
});

export const AuthBootstrapEnvelopeSchema = createSuccessEnvelopeSchema(
  AuthBootstrapDataSchema,
);
export const AuthSessionDataSchema = AuthBootstrapDataSchema;
export const AuthSessionEnvelopeSchema = AuthBootstrapEnvelopeSchema;

export type AuthBootstrapData = z.infer<typeof AuthBootstrapDataSchema>;
export type AuthBootstrapEnvelope = z.infer<typeof AuthBootstrapEnvelopeSchema>;
export type AuthSessionData = z.infer<typeof AuthSessionDataSchema>;
export type AuthSessionEnvelope = z.infer<typeof AuthSessionEnvelopeSchema>;

export const dashboardPaths = dashboardPathByRole;
