import { z } from 'zod';

import { createSuccessEnvelopeSchema } from './http.js';

export const userRoles = ['learner', 'content_manager', 'system_admin'] as const;
export const userStatuses = ['active', 'suspended'] as const;
export const authTokenTypes = ['password_reset'] as const;

const EmailSchema = z.string().trim().email().transform((value) => value.toLowerCase());
const PasswordSchema = z.string().min(8).max(72);

export const UserRoleSchema = z.enum(userRoles);
export const UserStatusSchema = z.enum(userStatuses);
export const AuthTokenTypeSchema = z.enum(authTokenTypes);

export type UserRole = z.infer<typeof UserRoleSchema>;
export type UserStatus = z.infer<typeof UserStatusSchema>;
export type AuthTokenType = z.infer<typeof AuthTokenTypeSchema>;

export const dashboardPathByRole: Record<UserRole, string> = {
  learner: '/learner',
  content_manager: '/content-manager',
  system_admin: '/admin',
};

export const CurrentUserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  displayName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  role: UserRoleSchema,
  status: UserStatusSchema,
});

export const RegisterRequestSchema = z.object({
  email: EmailSchema,
  password: PasswordSchema,
  displayName: z.string().trim().min(1).max(120).optional(),
});

export const LoginRequestSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1),
});

export const PasswordResetRequestSchema = z.object({
  email: EmailSchema,
});

export const PasswordResetConfirmRequestSchema = z.object({
  token: z.string().min(1),
  newPassword: PasswordSchema,
});

export const PasswordResetRequestResponseSchema = z.object({
  accepted: z.literal(true),
});

export const PasswordResetConfirmResponseSchema = z.object({
  completed: z.literal(true),
});

export const LogoutResponseSchema = z.object({
  loggedOut: z.literal(true),
});

export const CurrentUserEnvelopeSchema = createSuccessEnvelopeSchema(CurrentUserSchema);

export type CurrentUser = z.infer<typeof CurrentUserSchema>;
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;
export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type PasswordResetRequest = z.infer<typeof PasswordResetRequestSchema>;
export type PasswordResetConfirmRequest = z.infer<typeof PasswordResetConfirmRequestSchema>;
