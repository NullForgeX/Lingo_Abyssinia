import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { connectDatabase, disconnectDatabase } from '../connection.js';
import { startMongoTestHarness, type MongoTestHarness } from '@lingo/testing';
import { BadgeModel } from './badge.js';
import { ForumPostModel } from './forum-post.js';
import { ForumThreadModel } from './forum-thread.js';
import { LanguageModel } from './language.js';
import { LessonModel } from './lesson.js';
import { NotificationModel } from './notification.js';
import { UnitModel } from './unit.js';
import { UserBadgeModel } from './user-badge.js';
import { UserModel } from './user.js';

describe('database engagement models', () => {
  let mongoHarness: MongoTestHarness | undefined;

  beforeAll(async () => {
    mongoHarness = await startMongoTestHarness('lingo_engagement_database_test');
    await connectDatabase(mongoHarness.uri);

    await Promise.all([
      UserModel.init(),
      LanguageModel.init(),
      UnitModel.init(),
      LessonModel.init(),
      BadgeModel.init(),
      UserBadgeModel.init(),
      NotificationModel.init(),
      ForumThreadModel.init(),
      ForumPostModel.init(),
    ]);
    await Promise.all([
      UserModel.syncIndexes(),
      LanguageModel.syncIndexes(),
      UnitModel.syncIndexes(),
      LessonModel.syncIndexes(),
      BadgeModel.syncIndexes(),
      UserBadgeModel.syncIndexes(),
      NotificationModel.syncIndexes(),
      ForumThreadModel.syncIndexes(),
      ForumPostModel.syncIndexes(),
    ]);
  }, 180_000);

  beforeEach(async () => {
    await Promise.all([
      ForumPostModel.deleteMany({}),
      ForumThreadModel.deleteMany({}),
      NotificationModel.deleteMany({}),
      UserBadgeModel.deleteMany({}),
      BadgeModel.deleteMany({}),
      LessonModel.deleteMany({}),
      UnitModel.deleteMany({}),
      LanguageModel.deleteMany({}),
      UserModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoHarness) {
      await mongoHarness.stop();
    }
  }, 180_000);

  async function createFixture() {
    const learner = await UserModel.create({
      email: 'learner@example.com',
      passwordHash: 'hash',
    });
    const language = await LanguageModel.create({
      name: 'Amharic',
      slug: 'amharic',
      script: 'Ethiopic',
      proficiencyLevels: [{ code: 'beginner', label: 'Beginner', order: 0 }],
    });
    const unit = await UnitModel.create({
      languageId: language._id,
      title: 'Greetings',
      slug: 'greetings',
      order: 0,
    });
    const lesson = await LessonModel.create({
      languageId: language._id,
      unitId: unit._id,
      title: 'Morning Greetings',
      slug: 'morning-greetings',
      order: 0,
    });

    return { learner, language, lesson };
  }

  it('stores badge definitions and prevents duplicate codes', async () => {
    await BadgeModel.create({
      code: 'first-lesson',
      name: 'First Lesson',
      criteriaSummary: 'Complete one published lesson.',
    });

    await expect(
      BadgeModel.create({
        code: 'first-lesson',
        name: 'Duplicate',
        criteriaSummary: 'Complete one published lesson.',
      }),
    ).rejects.toThrow();
  });

  it('stores one active user badge award per learner and badge', async () => {
    const { learner, lesson } = await createFixture();
    const badge = await BadgeModel.create({
      code: 'first-lesson',
      name: 'First Lesson',
      criteriaSummary: 'Complete one published lesson.',
    });

    await UserBadgeModel.create({
      learnerId: learner._id,
      badgeId: badge._id,
      awardSourceType: 'lesson',
      awardSourceId: lesson._id,
    });

    await expect(
      UserBadgeModel.create({
        learnerId: learner._id,
        badgeId: badge._id,
      }),
    ).rejects.toThrow();
  });

  it('stores notifications with expected defaults and query shape', async () => {
    const { learner } = await createFixture();

    const notification = await NotificationModel.create({
      recipientUserId: learner._id,
      type: 'badge_awarded',
      sourceType: 'badge',
      summary: { title: 'Badge awarded', body: 'You earned a badge.' },
    });

    expect(notification.readAt).toBeNull();

    await expect(
      NotificationModel.find({ recipientUserId: learner._id, readAt: null })
        .sort({ createdAt: -1 })
        .exec(),
    ).resolves.toHaveLength(1);
  });

  it('stores forum threads and posts with moderation defaults', async () => {
    const { learner, language, lesson } = await createFixture();

    const thread = await ForumThreadModel.create({
      authorUserId: learner._id,
      languageId: language._id,
      lessonId: lesson._id,
      title: 'How do I pronounce this greeting?',
    });
    const post = await ForumPostModel.create({
      threadId: thread._id,
      authorUserId: learner._id,
      content: 'I hear a softer sound at the end.',
    });

    expect(thread.moderationState).toBe('visible');
    expect(thread.replyCount).toBe(0);
    expect(post.moderationState).toBe('visible');
  });

  it('validates enum and bounded content constraints', async () => {
    const { learner, language } = await createFixture();

    await expect(
      ForumThreadModel.create({
        authorUserId: learner._id,
        languageId: language._id,
        title: 'Invalid',
        moderationState: 'approved',
      }),
    ).rejects.toThrow();

    const thread = await ForumThreadModel.create({
      authorUserId: learner._id,
      languageId: language._id,
      title: 'Valid question',
    });

    await expect(
      ForumPostModel.create({
        threadId: thread._id,
        authorUserId: learner._id,
        content: 'x'.repeat(5_001),
      }),
    ).rejects.toThrow();
  });
});
