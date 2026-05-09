import { z } from 'zod';

import './openapi.js';

import { ObjectIdStringSchema } from './domain.js';
import {
  RequestMetadataSchema,
  createSuccessEnvelopeSchema,
  createSuccessEnvelopeWithMetaSchema,
} from './http.js';

export const userRoles = ['learner', 'content_manager', 'system_admin'] as const;
export const userStatuses = ['active', 'suspended'] as const;
export const authTokenTypes = ['password_reset'] as const;
export const sessionStatuses = ['active', 'expired', 'revoked'] as const;
export const sessionRevokeReasons = [
  'logout',
  'admin_revoked',
  'password_changed',
  'user_suspended',
] as const;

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
const BioSchema = z.string().trim().max(500).openapi({
  description: 'Optional learner-facing profile bio.',
  example: 'Learning Amharic for travel and family conversations.',
});
const TimezoneSchema = z.string().trim().min(1).max(80).openapi({
  description: 'IANA timezone name used for account-local scheduling.',
  example: 'Africa/Addis_Ababa',
});
const DailyLearningGoalMinutesSchema = z.number().int().min(1).max(480).openapi({
  description: 'Optional daily learning goal in minutes.',
  example: 20,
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
export const SessionStatusSchema = z.enum(sessionStatuses).openapi('SessionStatus', {
  description: 'Computed status for an authenticated account session.',
  example: 'active',
});
export const SessionRevokeReasonSchema = z.enum(sessionRevokeReasons).openapi('SessionRevokeReason', {
  description: 'Reason a persisted session was revoked.',
  example: 'logout',
});

export type UserRole = z.infer<typeof UserRoleSchema>;
export type UserStatus = z.infer<typeof UserStatusSchema>;
export type AuthTokenType = z.infer<typeof AuthTokenTypeSchema>;
export type SessionStatus = z.infer<typeof SessionStatusSchema>;
export type SessionRevokeReason = z.infer<typeof SessionRevokeReasonSchema>;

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

export const ProfileAvatarSchema = z.object({
  url: z.string().trim().url().max(2_048).nullable().openapi({
    description: 'Profile avatar URL.',
    example: 'https://cdn.example.com/avatars/learner-one.png',
  }),
  altText: z.string().trim().max(160).nullable().default(null).openapi({
    description: 'Accessible avatar description.',
    example: 'Learner One profile photo',
  }),
}).openapi('ProfileAvatar', {
  description: 'Profile avatar metadata exposed to clients.',
});

export const AccountPreferencesSchema = z.object({
  preferredLanguageId: ObjectIdStringSchema.nullable().default(null),
  dailyLearningGoalMinutes: DailyLearningGoalMinutesSchema.nullable().default(null),
  timezone: TimezoneSchema.nullable().default(null),
}).openapi('AccountPreferences', {
  description: 'User-controlled account preferences used by later learner flows.',
});

export const UserProfileSchema = CurrentUserSchema.extend({
  bio: BioSchema.nullable(),
  avatar: ProfileAvatarSchema,
  preferences: AccountPreferencesSchema,
}).openapi('UserProfile', {
  description: 'Full self-profile DTO for account pages.',
});

export const UserProfileUpdateRequestSchema = z.object({
  displayName: DisplayNameSchema.nullable().optional(),
  avatarUrl: z.string().trim().url().max(2_048).nullable().optional().openapi({
    description: 'Profile avatar URL.',
    example: 'https://cdn.example.com/avatars/learner-one.png',
  }),
  avatarAltText: z.string().trim().max(160).nullable().optional().openapi({
    description: 'Accessible avatar description.',
    example: 'Learner One profile photo',
  }),
  bio: BioSchema.nullable().optional(),
  preferredLanguageId: ObjectIdStringSchema.nullable().optional(),
  dailyLearningGoalMinutes: DailyLearningGoalMinutesSchema.nullable().optional(),
  timezone: TimezoneSchema.nullable().optional(),
}).refine((value) => Object.keys(value).length > 0, {
  message: 'At least one profile field must be provided.',
}).openapi('UserProfileUpdateRequest', {
  description: 'Request body for later authenticated self-profile updates.',
});

export const AdminUserSchema = UserProfileSchema.extend({
  suspendedAt: z.string().datetime().nullable(),
  suspendedByUserId: ObjectIdStringSchema.nullable(),
  suspensionReason: z.string().nullable(),
  lastLoginAt: z.string().datetime().nullable(),
  passwordChangedAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
}).openapi('AdminUser', {
  description: 'Sanitized user DTO for system-admin account management.',
});

export const AdminUserListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
  role: UserRoleSchema.optional(),
  status: UserStatusSchema.optional(),
  search: z.string().trim().min(1).max(120).optional(),
  sort: z.enum(['createdAt', 'email', 'role', 'status', 'lastLoginAt']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
}).openapi('AdminUserListQuery', {
  description: 'Query parameters for system-admin user listing.',
});

export const AdminUserListSchema = z.object({
  items: z.array(AdminUserSchema),
  pagination: z.object({
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    totalItems: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }),
}).openapi('AdminUserList', {
  description: 'Paginated system-admin user list.',
});

export const AdminCreateUserRequestSchema = z.object({
  email: EmailSchema,
  password: PasswordSchema,
  displayName: DisplayNameSchema.nullable().optional(),
  role: UserRoleSchema.default('learner'),
  status: UserStatusSchema.default('active'),
  suspensionReason: z.string().trim().min(1).max(500).nullable().optional(),
}).openapi('AdminCreateUserRequest', {
  description: 'Request body for system-admin user creation.',
});

export const AdminUpdateUserRequestSchema = z.object({
  displayName: DisplayNameSchema.nullable().optional(),
  avatarUrl: z.string().trim().url().max(2_048).nullable().optional(),
  avatarAltText: z.string().trim().max(160).nullable().optional(),
  bio: BioSchema.nullable().optional(),
  preferredLanguageId: ObjectIdStringSchema.nullable().optional(),
  dailyLearningGoalMinutes: DailyLearningGoalMinutesSchema.nullable().optional(),
  timezone: TimezoneSchema.nullable().optional(),
  role: UserRoleSchema.optional(),
  status: UserStatusSchema.optional(),
  suspensionReason: z.string().trim().max(500).nullable().optional(),
}).refine((value) => Object.keys(value).length > 0, {
  message: 'At least one user field must be provided.',
}).openapi('AdminUpdateUserRequest', {
  description: 'Request body for system-admin user profile, role, and status updates.',
});

export const AdminSuspendUserRequestSchema = z.object({
  reason: z.string().trim().min(1).max(500).nullable().optional(),
}).default({}).openapi('AdminSuspendUserRequest', {
  description: 'Request body for suspending a user account.',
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

export const PasswordChangeRequestSchema = z.object({
  currentPassword: z.string().min(1).openapi({
    description: 'Current account password.',
    example: 'StrongPass123!',
  }),
  newPassword: PasswordSchema,
}).openapi('PasswordChangeRequest', {
  description: 'Request body for authenticated password changes.',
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
export const PasswordChangeResponseSchema = z.object({
  changed: z.literal(true),
}).openapi('PasswordChangeResponse', {
  description: 'Acknowledgement that the authenticated password change completed.',
});
export const AccountSessionSchema = z.object({
  id: ObjectIdStringSchema,
  isCurrent: z.boolean().openapi({
    description: 'Whether this session matches the current access-token session.',
    example: true,
  }),
  status: SessionStatusSchema,
  userAgent: z.string().nullable().openapi({
    description: 'User agent recorded when the session was created.',
    example: 'Mozilla/5.0',
  }),
  ipAddress: z.string().nullable().openapi({
    description: 'IP address recorded when the session was created.',
    example: '127.0.0.1',
  }),
  lastUsedAt: z.string().datetime().nullable(),
  expiresAt: z.string().datetime(),
  revokedAt: z.string().datetime().nullable(),
  revokeReason: SessionRevokeReasonSchema.nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
}).openapi('AccountSession', {
  description: 'Sanitized account session DTO for self-service device/session management.',
});
export const AccountSessionListSchema = z.object({
  items: z.array(AccountSessionSchema),
}).openapi('AccountSessionList', {
  description: 'List of sessions owned by the authenticated account.',
});
export const SessionRevocationResponseSchema = z.object({
  revoked: z.literal(true),
}).openapi('SessionRevocationResponse', {
  description: 'Acknowledgement that a session revocation request completed.',
});
export const OtherSessionsRevocationResponseSchema = z.object({
  revokedCount: z.number().int().nonnegative().openapi({
    description: 'Number of non-current active sessions revoked.',
    example: 2,
  }),
}).openapi('OtherSessionsRevocationResponse', {
  description: 'Summary of a revoke-other-sessions operation.',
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
export const UserProfileEnvelopeSchema = createSuccessEnvelopeWithMetaSchema(
  UserProfileSchema,
  RequestMetadataSchema,
).openapi('UserProfileEnvelope', {
  description: 'Self-profile response envelope.',
});
export const AdminUserEnvelopeSchema = createSuccessEnvelopeWithMetaSchema(
  AdminUserSchema,
  RequestMetadataSchema,
).openapi('AdminUserEnvelope', {
  description: 'System-admin user detail response envelope.',
});
export const AdminUserListEnvelopeSchema = createSuccessEnvelopeSchema(
  AdminUserListSchema,
).openapi('AdminUserListEnvelope', {
  description: 'System-admin user list response envelope.',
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
export const PasswordChangeResponseEnvelopeSchema = createSuccessEnvelopeSchema(
  PasswordChangeResponseSchema,
).openapi('PasswordChangeResponseEnvelope', {
  description: 'Password-change response envelope.',
});
export const AccountSessionListEnvelopeSchema = createSuccessEnvelopeSchema(
  AccountSessionListSchema,
).openapi('AccountSessionListEnvelope', {
  description: 'Account session list response envelope.',
});
export const SessionRevocationResponseEnvelopeSchema = createSuccessEnvelopeSchema(
  SessionRevocationResponseSchema,
).openapi('SessionRevocationResponseEnvelope', {
  description: 'Session revocation response envelope.',
});
export const OtherSessionsRevocationResponseEnvelopeSchema = createSuccessEnvelopeSchema(
  OtherSessionsRevocationResponseSchema,
).openapi('OtherSessionsRevocationResponseEnvelope', {
  description: 'Other-session revocation response envelope.',
});

export type CurrentUser = z.infer<typeof CurrentUserSchema>;
export type ProfileAvatar = z.infer<typeof ProfileAvatarSchema>;
export type AccountPreferences = z.infer<typeof AccountPreferencesSchema>;
export type UserProfile = z.infer<typeof UserProfileSchema>;
export type UserProfileUpdateRequest = z.infer<typeof UserProfileUpdateRequestSchema>;
export type AdminUser = z.infer<typeof AdminUserSchema>;
export type AdminUserListQuery = z.infer<typeof AdminUserListQuerySchema>;
export type AdminCreateUserRequest = z.infer<typeof AdminCreateUserRequestSchema>;
export type AdminUpdateUserRequest = z.infer<typeof AdminUpdateUserRequestSchema>;
export type AdminSuspendUserRequest = z.infer<typeof AdminSuspendUserRequestSchema>;
export type AccountSession = z.infer<typeof AccountSessionSchema>;
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;
export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type PasswordResetRequest = z.infer<typeof PasswordResetRequestSchema>;
export type PasswordResetConfirmRequest = z.infer<typeof PasswordResetConfirmRequestSchema>;
export type PasswordChangeRequest = z.infer<typeof PasswordChangeRequestSchema>;
