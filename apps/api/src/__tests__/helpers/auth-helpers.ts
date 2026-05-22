import request from 'supertest';

import { SessionModel, UserModel } from '@lingo/database';
import { createCookieHeader, getSetCookieHeaders } from '@lingo/testing';

import type { createApp } from '../../app.js';

type UserRole = 'learner' | 'content_manager' | 'system_admin';
type UserStatus = 'active' | 'suspended';

export type TestUser = {
  userId: string;
  email: string;
  role: UserRole;
  cookieHeader: string;
};

let nextEmailIndex = 0;

export function uniqueEmail(prefix = 'user') {
  nextEmailIndex += 1;
  return `${prefix}-${process.pid}-${nextEmailIndex}@example.com`;
}

export async function registerTestUser(
  app: ReturnType<typeof createApp>,
  input: {
    email?: string;
    role?: UserRole;
    status?: UserStatus;
  } = {},
): Promise<TestUser> {
  const email = input.email ?? uniqueEmail('user');
  const registration = await request(app).post('/api/v1/auth/register').send({
    email,
    password: 'StrongPass123!',
  });

  if (registration.status !== 200) {
    throw new Error(
      `Failed to register test user (${email}): ${registration.status} ${JSON.stringify(
        registration.body,
      )}`,
    );
  }

  const userId = registration.body.data.id as string;
  const roleUpdates: Record<string, unknown> = {};

  if (input.role && input.role !== 'learner') {
    roleUpdates.role = input.role;
  }

  if (input.status === 'suspended') {
    roleUpdates.status = 'suspended';
  }

  if (Object.keys(roleUpdates).length > 0) {
    await UserModel.findByIdAndUpdate(userId, { $set: roleUpdates });
  }

  return {
    userId,
    email,
    role: input.role ?? 'learner',
    cookieHeader: createCookieHeader(getSetCookieHeaders(registration)),
  };
}

export async function revokeAllSessions(userId: string) {
  await SessionModel.updateMany(
    { userId, revokedAt: null },
    {
      $set: {
        revokedAt: new Date(),
        revokeReason: 'admin_revoked',
      },
    },
  );
}
