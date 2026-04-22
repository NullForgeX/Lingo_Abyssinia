import { z } from 'zod';

import './openapi.js';

import {
  RequestMetadataSchema,
  createSuccessEnvelopeSchema,
  createSuccessEnvelopeWithMetaSchema,
} from './http.js';

export const userRoles = ['learner', 'content_manager', 'system_admin'] as const;
export const userStatuses = ['active', 'suspended'] as const;
export const authTokenTypes = ['password_reset'] as const;

const EmailInputSchema = z.string().trim().email().openapi({
  description: 'User email address.',
  example: 'learner@example.com',
});
const EmailSchema = EmailInputSchema.transform((value) => value.toLowerCase());
const PasswordSchema = z.string().min(8).max(72).openapi({
  description: 'Account password.',
  example: 'StrongPass123!',
});
const DisplayNameSchema = z.string().trim().min(1).max(120).openapi({
  description: 'Optional learner-facing display name.',
  example: 'Learner One',
});

export const UserRoleSchema = z.enum(userRoles).openapi('UserRole', {
  description: 'Supported application roles.',
  example: 'learner',
});
export const UserStatusSchema = z.enum(userStatuses).openapi('UserStatus', {
  description: 'Current account status.',
  example: 'active',
});
export const AuthTokenTypeSchema = z.enum(authTokenTypes).openapi('AuthTokenType', {
  description: 'Type of auth token persisted by the backend.',
  example: 'password_reset',
});

export type UserRole = z.infer<typeof UserRoleSchema>;
export type UserStatus = z.infer<typeof UserStatusSchema>;
export type AuthTokenType = z.infer<typeof AuthTokenTypeSchema>;

export const dashboardPathByRole: Record<UserRole, string> = {
  learner: '/learner',
  content_manager: '/content-manager',
  system_admin: '/admin',
};

export const CurrentUserSchema = z.object({
  id: z.string().openapi({
    example: '6804d0f4f89d4b82ce0f8b01',
  }),
  email: z.string().email().openapi({
    example: 'learner@example.com',
  }),
  displayName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  role: UserRoleSchema,
  status: UserStatusSchema,
}).openapi('CurrentUser', {
  description: 'Authenticated user profile returned by the API.',
});

export const RegisterRequestInputSchema = z.object({
  email: EmailInputSchema,
  password: PasswordSchema,
  displayName: DisplayNameSchema.optional(),
}).openapi('RegisterRequest', {
  description: 'Request body for learner registration.',
});

export const RegisterRequestSchema = z.object({
  email: EmailSchema,
  password: PasswordSchema,
  displayName: DisplayNameSchema.optional(),
});

export const LoginRequestInputSchema = z.object({
  email: EmailInputSchema,
  password: z.string().min(1),
}).openapi('LoginRequest', {
  description: 'Request body for account login.',
});

export const LoginRequestSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1).openapi({
    description: 'Account password.',
    example: 'StrongPass123!',
  }),
});

export const PasswordResetRequestInputSchema = z.object({
  email: EmailInputSchema,
}).openapi('PasswordResetRequest', {
  description: 'Request body for starting the password reset flow.',
});

export const PasswordResetRequestSchema = z.object({
  email: EmailSchema,
});

export const PasswordResetConfirmRequestSchema = z.object({
  token: z.string().min(1).openapi({
    description: 'Raw password reset token issued by the backend.',
    example: 'raw-reset-token',
  }),
  newPassword: PasswordSchema,
}).openapi('PasswordResetConfirmRequest', {
  description: 'Request body for completing the password reset flow.',
});

export const PasswordResetRequestResponseSchema = z.object({
  accepted: z.literal(true),
}).openapi('PasswordResetRequestResponse', {
  description: 'Acknowledgement that the password reset flow was accepted.',
});

export const PasswordResetConfirmResponseSchema = z.object({
  completed: z.literal(true),
}).openapi('PasswordResetConfirmResponse', {
  description: 'Acknowledgement that the password reset flow completed.',
});

export const LogoutResponseSchema = z.object({
  loggedOut: z.literal(true),
}).openapi('LogoutResponse', {
  description: 'Logout acknowledgement payload.',
});

export const CurrentUserEnvelopeSchema = createSuccessEnvelopeWithMetaSchema(
  CurrentUserSchema,
  RequestMetadataSchema,
).openapi('CurrentUserEnvelope', {
  description: 'Current-user response envelope.',
});
export const LogoutResponseEnvelopeSchema = createSuccessEnvelopeSchema(
  LogoutResponseSchema,
).openapi('LogoutResponseEnvelope', {
  description: 'Logout response envelope.',
});
export const PasswordResetRequestResponseEnvelopeSchema = createSuccessEnvelopeSchema(
  PasswordResetRequestResponseSchema,
).openapi('PasswordResetRequestResponseEnvelope', {
  description: 'Password-reset request response envelope.',
});
export const PasswordResetConfirmResponseEnvelopeSchema = createSuccessEnvelopeSchema(
  PasswordResetConfirmResponseSchema,
).openapi('PasswordResetConfirmResponseEnvelope', {
  description: 'Password-reset confirm response envelope.',
});

export type CurrentUser = z.infer<typeof CurrentUserSchema>;
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;
export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type PasswordResetRequest = z.infer<typeof PasswordResetRequestSchema>;
export type PasswordResetConfirmRequest = z.infer<typeof PasswordResetConfirmRequestSchema>;
