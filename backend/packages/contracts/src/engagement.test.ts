import { describe, expect, it } from 'vitest';

import {
  BadgeCreateRequestSchema,
  CommunityPostCreateRequestSchema,
  CommunityThreadCreateRequestSchema,
  CommunityThreadListQuerySchema,
  EngagementListQuerySchema,
  ForumPostCreateRequestSchema,
  ForumThreadCreateRequestSchema,
  ModerationUpdateRequestSchema,
  NotificationListQuerySchema,
  NotificationCreateRequestSchema,
  UserBadgeCreateRequestSchema,
} from './engagement.js';

describe('engagement contracts', () => {
  const userId = '6804d0f4f89d4b82ce0f8b01';
  const badgeId = '6804d0f4f89d4b82ce0f8b02';
  const languageId = '6804d0f4f89d4b82ce0f8b03';
  const lessonId = '6804d0f4f89d4b82ce0f8b04';
  const threadId = '6804d0f4f89d4b82ce0f8b05';

  it('validates badge definitions with defaults', () => {
    const badge = BadgeCreateRequestSchema.parse({
      code: 'first-lesson',
      name: 'First Lesson',
      criteriaSummary: 'Complete one published lesson.',
    });

    expect(badge.status).toBe('active');
    expect(badge.points).toBe(0);

    expect(() =>
      BadgeCreateRequestSchema.parse({
        code: 'First Lesson',
        name: 'First Lesson',
        criteriaSummary: 'Complete one published lesson.',
      }),
    ).toThrow();
  });

  it('bounds badge and forum text payloads', () => {
    expect(() =>
      BadgeCreateRequestSchema.parse({
        code: 'long-badge',
        name: 'Long Badge',
        criteriaSummary: 'x'.repeat(1_001),
      }),
    ).toThrow();

    expect(() =>
      ForumPostCreateRequestSchema.parse({
        threadId,
        authorUserId: userId,
        content: 'x'.repeat(5_001),
      }),
    ).toThrow();
  });

  it('validates user badge award history payloads', () => {
    const award = UserBadgeCreateRequestSchema.parse({
      learnerId: userId,
      badgeId,
      awardedAt: '2026-04-20T12:34:56.000Z',
      awardSourceType: 'lesson',
      awardSourceId: lessonId,
    });

    expect(award.revokedAt).toBeNull();

    expect(() =>
      UserBadgeCreateRequestSchema.parse({
        learnerId: userId,
        badgeId,
        awardedAt: 'not-a-date',
      }),
    ).toThrow();
  });

  it('validates compact notification payloads', () => {
    const notification = NotificationCreateRequestSchema.parse({
      recipientUserId: userId,
      type: 'badge_awarded',
      sourceType: 'badge',
      sourceId: badgeId,
      summary: {
        title: 'Badge awarded',
        body: 'You earned First Lesson.',
      },
    });

    expect(notification.readAt).toBeNull();

    expect(() =>
      NotificationCreateRequestSchema.parse({
        recipientUserId: userId,
        type: 'email',
        summary: { title: 'Unsupported' },
      }),
    ).toThrow();
  });

  it('validates forum thread/post payloads with defaults', () => {
    const thread = ForumThreadCreateRequestSchema.parse({
      authorUserId: userId,
      languageId,
      lessonId,
      title: 'How do I pronounce this greeting?',
    });

    expect(thread.moderationState).toBe('visible');
    expect(thread.replyCount).toBe(0);

    const post = ForumPostCreateRequestSchema.parse({
      threadId,
      authorUserId: userId,
      content: 'I hear a softer sound at the end.',
    });

    expect(post.moderationState).toBe('visible');
  });

  it('validates community runtime requests and filters', () => {
    expect(
      CommunityThreadCreateRequestSchema.parse({
        lessonId,
        title: 'How do I pronounce this greeting?',
      }),
    ).toEqual({
      lessonId,
      title: 'How do I pronounce this greeting?',
    });

    expect(() =>
      CommunityThreadCreateRequestSchema.parse({
        title: 'Missing scope',
      }),
    ).toThrow();

    expect(
      CommunityPostCreateRequestSchema.parse({
        content: 'I hear a softer sound at the end.',
      }),
    ).toEqual({
      content: 'I hear a softer sound at the end.',
    });

    expect(
      ModerationUpdateRequestSchema.parse({
        moderationState: 'hidden',
      }),
    ).toEqual({
      moderationState: 'hidden',
    });

    expect(
      CommunityThreadListQuerySchema.parse({
        lessonId,
        moderationState: 'visible',
        pageSize: '5',
      }),
    ).toEqual({
      lessonId,
      moderationState: 'visible',
      page: 1,
      pageSize: 5,
      order: 'desc',
    });
  });

  it('validates notification inbox filters', () => {
    expect(
      NotificationListQuerySchema.parse({
        type: 'badge_awarded',
        unreadOnly: 'true',
      }),
    ).toEqual({
      type: 'badge_awarded',
      unreadOnly: true,
      page: 1,
      pageSize: 20,
      order: 'desc',
    });
  });

  it('supports engagement list query filters', () => {
    expect(
      EngagementListQuerySchema.parse({
        recipientUserId: userId,
        type: 'forum_reply',
        unreadOnly: 'true',
        pageSize: '10',
      }),
    ).toEqual({
      recipientUserId: userId,
      type: 'forum_reply',
      unreadOnly: true,
      page: 1,
      pageSize: 10,
      order: 'desc',
    });
  });
});
