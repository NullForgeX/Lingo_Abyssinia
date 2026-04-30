import { z } from 'zod';

export const AppEventKeys = {
  USER_SIGNED_UP: 'user.signed_up',
  USER_LOGGED_IN: 'user.logged_in',
  LESSON_COMPLETED: 'lesson.completed',
  COMMUNITY_REPLY: 'community.reply_created',
} as const;

export type AppEventKey = typeof AppEventKeys[keyof typeof AppEventKeys];

// Payloads for each event
export const UserSignedUpPayloadSchema = z.object({
  userId: z.string(),
  email: z.string().email(),
  timestamp: z.string().datetime(),
});

export const UserLoggedInPayloadSchema = z.object({
  userId: z.string(),
  sessionId: z.string(),
  timestamp: z.string().datetime(),
});

export const LessonCompletedPayloadSchema = z.object({
  userId: z.string(),
  lessonId: z.string(),
  score: z.number().optional(),
  timestamp: z.string().datetime(),
});

export const CommunityReplyPayloadSchema = z.object({
  actorId: z.string(),
  threadId: z.string(),
  replyId: z.string(),
  threadOwnerId: z.string(),
  timestamp: z.string().datetime(),
});

// Infer types
export type UserSignedUpPayload = z.infer<typeof UserSignedUpPayloadSchema>;
export type UserLoggedInPayload = z.infer<typeof UserLoggedInPayloadSchema>;
export type LessonCompletedPayload = z.infer<typeof LessonCompletedPayloadSchema>;
export type CommunityReplyPayload = z.infer<typeof CommunityReplyPayloadSchema>;

export type AppEventMap = {
  [AppEventKeys.USER_SIGNED_UP]: UserSignedUpPayload;
  [AppEventKeys.USER_LOGGED_IN]: UserLoggedInPayload;
  [AppEventKeys.LESSON_COMPLETED]: LessonCompletedPayload;
  [AppEventKeys.COMMUNITY_REPLY]: CommunityReplyPayload;
};
