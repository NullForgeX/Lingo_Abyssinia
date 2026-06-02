import { z } from 'zod';

export const AppEventKeys = {
  USER_SIGNED_UP: 'user.signed_up',
  USER_LOGGED_IN: 'user.logged_in',
  LESSON_COMPLETED: 'lesson.completed',
  QUIZ_RESULT: 'quiz.result_scored',
  BADGE_AWARDED: 'badge.awarded',
  CERTIFICATE_ISSUED: 'certificate.issued',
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

export const QuizResultPayloadSchema = z.object({
  userId: z.string(),
  attemptId: z.string(),
  lessonId: z.string(),
  percentage: z.number().min(0).max(100),
  passed: z.boolean(),
  timestamp: z.string().datetime(),
});

export const BadgeAwardedPayloadSchema = z.object({
  userId: z.string(),
  badgeId: z.string(),
  badgeName: z.string(),
  timestamp: z.string().datetime(),
});

export const CertificateIssuedPayloadSchema = z.object({
  userId: z.string(),
  certificateId: z.string(),
  languageId: z.string(),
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
export type QuizResultPayload = z.infer<typeof QuizResultPayloadSchema>;
export type BadgeAwardedPayload = z.infer<typeof BadgeAwardedPayloadSchema>;
export type CertificateIssuedPayload = z.infer<typeof CertificateIssuedPayloadSchema>;
export type CommunityReplyPayload = z.infer<typeof CommunityReplyPayloadSchema>;

export type AppEventMap = {
  [AppEventKeys.USER_SIGNED_UP]: UserSignedUpPayload;
  [AppEventKeys.USER_LOGGED_IN]: UserLoggedInPayload;
  [AppEventKeys.LESSON_COMPLETED]: LessonCompletedPayload;
  [AppEventKeys.QUIZ_RESULT]: QuizResultPayload;
  [AppEventKeys.BADGE_AWARDED]: BadgeAwardedPayload;
  [AppEventKeys.CERTIFICATE_ISSUED]: CertificateIssuedPayload;
  [AppEventKeys.COMMUNITY_REPLY]: CommunityReplyPayload;
};
