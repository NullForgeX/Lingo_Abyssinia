import { describe, expect, it } from 'vitest';

import {
  AccountPreferencesSchema,
  AccountSessionSchema,
  AdminCreateUserRequestSchema,
  AdminSuspendUserRequestSchema,
  AdminUpdateUserRequestSchema,
  AdminUserListQuerySchema,
  AdminUserSchema,
  CurrentUserSchema,
  PasswordChangeRequestSchema,
  SessionRevocationResponseSchema,
  UserProfileSchema,
  UserProfileUpdateRequestSchema,
} from './auth.js';

describe('auth account contracts', () => {
  it('keeps current-user shape backward compatible', () => {
    const currentUser = CurrentUserSchema.parse({
      id: '6804d0f4f89d4b82ce0f8b01',
      email: 'learner@example.com',
      displayName: 'Learner One',
      avatarUrl: null,
      role: 'learner',
      status: 'active',
    });

    expect(Object.keys(currentUser).sort()).toEqual([
      'avatarUrl',
      'displayName',
      'email',
      'id',
      'role',
      'status',
    ]);
  });

  it('validates full user profile DTOs', () => {
    const profile = UserProfileSchema.parse({
      id: '6804d0f4f89d4b82ce0f8b01',
      email: 'learner@example.com',
      displayName: 'Learner One',
      avatarUrl: 'https://cdn.example.com/avatar.png',
      role: 'learner',
      status: 'active',
      bio: 'Learning Amharic.',
      avatar: {
        url: 'https://cdn.example.com/avatar.png',
        altText: 'Learner One profile photo',
      },
      preferences: {
        preferredLanguageId: '6804d0f4f89d4b82ce0f8b02',
        dailyLearningGoalMinutes: 20,
        timezone: 'Africa/Addis_Ababa',
      },
    });

    expect(profile.preferences.dailyLearningGoalMinutes).toBe(20);
  });

  it('applies account preference defaults', () => {
    expect(AccountPreferencesSchema.parse({})).toEqual({
      preferredLanguageId: null,
      dailyLearningGoalMinutes: null,
      timezone: null,
    });
  });

  it('bounds profile update fields', () => {
    expect(
      UserProfileUpdateRequestSchema.parse({
        displayName: null,
        avatarUrl: null,
        bio: 'x'.repeat(500),
        preferredLanguageId: null,
        dailyLearningGoalMinutes: 30,
        timezone: 'Africa/Addis_Ababa',
      }),
    ).toMatchObject({
      displayName: null,
      dailyLearningGoalMinutes: 30,
    });

    expect(() =>
      UserProfileUpdateRequestSchema.parse({
        avatarUrl: 'not-a-url',
      }),
    ).toThrow();
    expect(() =>
      UserProfileUpdateRequestSchema.parse({
        bio: 'x'.repeat(501),
      }),
    ).toThrow();
    expect(() =>
      UserProfileUpdateRequestSchema.parse({
        dailyLearningGoalMinutes: 481,
      }),
    ).toThrow();
    expect(() => UserProfileUpdateRequestSchema.parse({})).toThrow();
  });

  it('validates authenticated password change payloads', () => {
    expect(
      PasswordChangeRequestSchema.parse({
        currentPassword: 'StrongPass123!',
        newPassword: 'NewStrongPass456!',
      }),
    ).toEqual({
      currentPassword: 'StrongPass123!',
      newPassword: 'NewStrongPass456!',
    });

    expect(() =>
      PasswordChangeRequestSchema.parse({
        currentPassword: '',
        newPassword: 'NewStrongPass456!',
      }),
    ).toThrow();
    expect(() =>
      PasswordChangeRequestSchema.parse({
        currentPassword: 'StrongPass123!',
        newPassword: 'short',
      }),
    ).toThrow();
  });

  it('validates sanitized account session payloads', () => {
    const session = AccountSessionSchema.parse({
      id: '6804d0f4f89d4b82ce0f8b01',
      isCurrent: true,
      status: 'active',
      userAgent: 'Mozilla/5.0',
      ipAddress: '127.0.0.1',
      lastUsedAt: null,
      expiresAt: '2026-05-07T12:00:00.000Z',
      revokedAt: null,
      revokeReason: null,
      createdAt: '2026-05-07T10:00:00.000Z',
      updatedAt: '2026-05-07T10:00:00.000Z',
    });

    expect(session.isCurrent).toBe(true);
    expect(session.status).toBe('active');

    expect(() =>
      AccountSessionSchema.parse({
        ...session,
        id: 'not-an-object-id',
      }),
    ).toThrow();
    expect(() =>
      AccountSessionSchema.parse({
        ...session,
        status: 'unknown',
      }),
    ).toThrow();
    expect(() =>
      AccountSessionSchema.parse({
        ...session,
        revokeReason: 'manual',
      }),
    ).toThrow();
  });

  it('validates session revocation acknowledgements', () => {
    expect(SessionRevocationResponseSchema.parse({ revoked: true })).toEqual({
      revoked: true,
    });
    expect(() => SessionRevocationResponseSchema.parse({ revoked: false })).toThrow();
  });

  it('validates admin user management contracts', () => {
    const adminUser = AdminUserSchema.parse({
      id: '6804d0f4f89d4b82ce0f8b01',
      email: 'manager@example.com',
      displayName: 'Manager One',
      avatarUrl: null,
      role: 'content_manager',
      status: 'active',
      bio: null,
      avatar: {
        url: null,
        altText: null,
      },
      preferences: {
        preferredLanguageId: null,
        dailyLearningGoalMinutes: null,
        timezone: null,
      },
      suspendedAt: null,
      suspendedByUserId: null,
      suspensionReason: null,
      lastLoginAt: null,
      passwordChangedAt: null,
      createdAt: '2026-05-07T10:00:00.000Z',
      updatedAt: '2026-05-07T10:00:00.000Z',
    });

    expect(adminUser.role).toBe('content_manager');
    expect(AdminUserListQuerySchema.parse({})).toMatchObject({
      page: 1,
      pageSize: 20,
      sort: 'createdAt',
      order: 'desc',
    });
    expect(AdminCreateUserRequestSchema.parse({
      email: 'Manager@Example.com',
      password: 'StrongPass123!',
      status: 'suspended',
      suspensionReason: 'Invited after review',
    })).toMatchObject({
      email: 'manager@example.com',
      role: 'learner',
      status: 'suspended',
      suspensionReason: 'Invited after review',
    });
    expect(AdminUpdateUserRequestSchema.parse({
      role: 'system_admin',
      status: 'active',
      displayName: null,
    })).toMatchObject({
      role: 'system_admin',
      status: 'active',
      displayName: null,
    });
    expect(AdminSuspendUserRequestSchema.parse({ reason: 'Policy review' })).toEqual({
      reason: 'Policy review',
    });
    expect(AdminSuspendUserRequestSchema.parse(undefined)).toEqual({});
    expect(() => AdminUserListQuerySchema.parse({ role: 'owner' })).toThrow();
    expect(() => AdminSuspendUserRequestSchema.parse({ reason: '' })).toThrow();
    expect(() => AdminUpdateUserRequestSchema.parse({})).toThrow();
  });
});
