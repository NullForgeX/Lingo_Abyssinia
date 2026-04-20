import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';

import { connectDatabase, disconnectDatabase } from '../connection.js';
import { AuthTokenModel } from './auth-token.js';
import { SessionModel } from './session.js';
import { UserModel } from './user.js';

function getExternalDatabaseUrl() {
  const baseDatabaseUrl = process.env.TEST_DATABASE_URL_BASE;

  if (!baseDatabaseUrl) {
    return null;
  }

  return `${baseDatabaseUrl.replace(/\/$/, '')}/lingo_database_test`;
}

describe('database auth models', () => {
  let mongoServer: MongoMemoryServer | undefined;

  beforeAll(async () => {
    const externalDatabaseUrl = getExternalDatabaseUrl();

    if (externalDatabaseUrl) {
      await connectDatabase(externalDatabaseUrl);
    } else {
      mongoServer = await MongoMemoryServer.create();
      await connectDatabase(mongoServer.getUri());
    }

    await Promise.all([UserModel.init(), SessionModel.init(), AuthTokenModel.init()]);
  }, 180_000);

  beforeEach(async () => {
    await Promise.all([
      AuthTokenModel.deleteMany({}),
      SessionModel.deleteMany({}),
      UserModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
  }, 180_000);

  it('normalizes user emails and enforces uniqueness', async () => {
    const user = await UserModel.create({
      email: 'Learner@Example.com',
      passwordHash: 'hash',
      role: 'learner',
      status: 'active',
    });

    expect(user.email).toBe('learner@example.com');

    await expect(
      UserModel.create({
        email: 'learner@example.com',
        passwordHash: 'hash',
        role: 'learner',
        status: 'active',
      }),
    ).rejects.toThrow();
  });

  it('requires password hashes for active users', async () => {
    await expect(
      UserModel.create({
        email: 'learner@example.com',
        role: 'learner',
        status: 'active',
      }),
    ).rejects.toThrow();
  });

  it('enforces refresh token hash uniqueness on sessions', async () => {
    const user = await UserModel.create({
      email: 'learner@example.com',
      passwordHash: 'hash',
      role: 'learner',
      status: 'active',
    });

    await SessionModel.create({
      userId: user._id,
      refreshTokenHash: 'shared-hash',
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(
      SessionModel.create({
        userId: user._id,
        refreshTokenHash: 'shared-hash',
        expiresAt: new Date(Date.now() + 60_000),
      }),
    ).rejects.toThrow();
  });

  it('stores password reset auth tokens with the expected defaults', async () => {
    const user = await UserModel.create({
      email: 'learner@example.com',
      passwordHash: 'hash',
      role: 'learner',
      status: 'active',
    });

    const authToken = await AuthTokenModel.create({
      userId: user._id,
      type: 'password_reset',
      tokenHash: 'reset-hash',
      expiresAt: new Date(Date.now() + 60_000),
    });

    expect(authToken.type).toBe('password_reset');
    expect(authToken.usedAt).toBeNull();
  });
});
