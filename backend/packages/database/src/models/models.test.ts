import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { connectDatabase, disconnectDatabase } from '../connection.js';
import { startMongoTestHarness, type MongoTestHarness } from '@lingo/testing';
import { AuthTokenModel } from './auth-token.js';
import { SessionModel } from './session.js';
import { UserModel } from './user.js';

describe('database auth models', () => {
  let mongoHarness: MongoTestHarness | undefined;

  beforeAll(async () => {
    mongoHarness = await startMongoTestHarness('lingo_database_test');
    await connectDatabase(mongoHarness.uri);

    await Promise.all([UserModel.init(), SessionModel.init(), AuthTokenModel.init()]);
    await Promise.all([UserModel.syncIndexes(), SessionModel.syncIndexes(), AuthTokenModel.syncIndexes()]);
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
    if (mongoHarness) {
      await mongoHarness.stop();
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

  it('stores profile-safe account fields with expected defaults and bounds', async () => {
    const user = await UserModel.create({
      email: 'learner@example.com',
      passwordHash: 'hash',
      displayName: 'Learner One',
      bio: 'Learning Amharic.',
      avatarUrl: 'https://cdn.example.com/avatar.png',
      avatarAltText: 'Learner One profile photo',
      dailyLearningGoalMinutes: 20,
      timezone: 'Africa/Addis_Ababa',
    });

    expect(user.bio).toBe('Learning Amharic.');
    expect(user.preferredLanguageId).toBeNull();
    expect(user.dailyLearningGoalMinutes).toBe(20);
    expect(user.timezone).toBe('Africa/Addis_Ababa');

    await expect(
      UserModel.create({
        email: 'bounded@example.com',
        passwordHash: 'hash',
        bio: 'x'.repeat(501),
      }),
    ).rejects.toThrow();
    await expect(
      UserModel.create({
        email: 'goal@example.com',
        passwordHash: 'hash',
        dailyLearningGoalMinutes: 481,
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
