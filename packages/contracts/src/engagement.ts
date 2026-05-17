import { z } from 'zod';

import './openapi.js';

import {
  ActivationStateSchema,
  MediaReferenceSchema,
  ModerationStateSchema,
  NotificationTypeSchema,
  ObjectIdStringSchema,
  ResourceMetadataSchema,
  SlugSchema,
  createBoundedTextSchema,
} from './domain.js';
import {
  PaginationQuerySchema,
  createPaginatedSuccessEnvelopeSchema,
  createSuccessEnvelopeSchema,
} from './http.js';

const BadgeNameSchema = createBoundedTextSchema({
  min: 1,
  max: 120,
  description: 'Learner-facing badge name.',
  example: 'First Lesson',
});

const BadgeDescriptionSchema = createBoundedTextSchema({
  max: 1_000,
  description: 'Learner-facing badge description.',
  example: 'Awarded after completing the first lesson.',
});

const CriteriaSummarySchema = createBoundedTextSchema({
  min: 1,
  max: 1_000,
  description: 'Human-readable award criteria summary.',
  example: 'Complete one published lesson.',
});

const SourceTypeSchema = z.enum([
  'lesson',
  'exercise',
  'quiz_attempt',
  'progress',
  'badge',
  'certificate',
  'forum_thread',
  'forum_post',
  'system',
]).openapi('EngagementSourceType', {
  description: 'Resource type that caused or anchors an engagement record.',
  example: 'lesson',
});

const NotificationSummarySchema = z.object({
  title: z.string().trim().min(1).max(160).openapi({
    example: 'Badge awarded',
  }),
  body: z.string().trim().max(500).optional().openapi({
    example: 'You earned the First Lesson badge.',
  }),
  actionUrl: z.string().trim().max(2_048).optional().openapi({
    example: '/learner/badges',
  }),
}).openapi('NotificationSummary', {
  description: 'Compact presentation summary for an in-app notification.',
});

export const BadgeSchema = ResourceMetadataSchema.extend({
  code: SlugSchema,
  name: BadgeNameSchema,
  description: BadgeDescriptionSchema.optional(),
  status: ActivationStateSchema,
  criteriaSummary: CriteriaSummarySchema,
  points: z.number().int().nonnegative().max(100_000).default(0),
  iconMedia: MediaReferenceSchema.optional(),
}).openapi('Badge', {
  description: 'Badge award definition.',
});

export const UserBadgeSchema = ResourceMetadataSchema.extend({
  learnerId: ObjectIdStringSchema,
  badgeId: ObjectIdStringSchema,
  awardedAt: z.string().datetime(),
  awardSourceType: SourceTypeSchema.optional(),
  awardSourceId: ObjectIdStringSchema.optional(),
  revokedAt: z.string().datetime().nullable().default(null),
}).openapi('UserBadge', {
  description: 'Badge award history for a learner.',
});

export const NotificationSchema = ResourceMetadataSchema.extend({
  recipientUserId: ObjectIdStringSchema,
  actorUserId: ObjectIdStringSchema.optional(),
  type: NotificationTypeSchema,
  sourceType: SourceTypeSchema.optional(),
  sourceId: ObjectIdStringSchema.optional(),
  summary: NotificationSummarySchema,
  readAt: z.string().datetime().nullable().default(null),
}).openapi('Notification', {
  description: 'Compact in-app notification record.',
});

export const ForumThreadSchema = ResourceMetadataSchema.extend({
  authorUserId: ObjectIdStringSchema,
  languageId: ObjectIdStringSchema.optional(),
  lessonId: ObjectIdStringSchema.optional(),
  title: z.string().trim().min(1).max(180).openapi({
    example: 'How do I pronounce this greeting?',
  }),
  moderationState: ModerationStateSchema,
  replyCount: z.number().int().nonnegative().default(0),
  lastActivityAt: z.string().datetime().nullable().default(null),
  lockedAt: z.string().datetime().nullable().default(null),
}).openapi('ForumThread', {
  description: 'Discussion thread scoped to a language or lesson.',
});

export const ForumPostSchema = ResourceMetadataSchema.extend({
  threadId: ObjectIdStringSchema,
  authorUserId: ObjectIdStringSchema,
  parentPostId: ObjectIdStringSchema.optional(),
  content: z.string().trim().min(1).max(5_000).openapi({
    example: 'I hear a softer sound at the end. Is that correct?',
  }),
  moderationState: ModerationStateSchema,
  moderatedAt: z.string().datetime().nullable().default(null),
  moderatedByUserId: ObjectIdStringSchema.optional(),
}).openapi('ForumPost', {
  description: 'Discussion post within a forum thread.',
});

export const BadgeCreateRequestSchema = BadgeSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
}).extend({
  status: ActivationStateSchema.default('active'),
  points: z.number().int().nonnegative().max(100_000).default(0),
}).openapi('BadgeCreateRequest');
export const BadgeUpdateRequestSchema = BadgeCreateRequestSchema.partial().openapi(
  'BadgeUpdateRequest',
);

export const UserBadgeCreateRequestSchema = UserBadgeSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
}).openapi('UserBadgeCreateRequest');
export const UserBadgeUpdateRequestSchema = UserBadgeCreateRequestSchema.partial().openapi(
  'UserBadgeUpdateRequest',
);

export const NotificationCreateRequestSchema = NotificationSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
}).openapi('NotificationCreateRequest');
export const NotificationUpdateRequestSchema = NotificationCreateRequestSchema.partial().openapi(
  'NotificationUpdateRequest',
);

export const ForumThreadCreateRequestSchema = ForumThreadSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
}).extend({
  moderationState: ModerationStateSchema.default('visible'),
  replyCount: z.number().int().nonnegative().default(0),
}).openapi('ForumThreadCreateRequest');
export const ForumThreadUpdateRequestSchema = ForumThreadCreateRequestSchema.partial().openapi(
  'ForumThreadUpdateRequest',
);

export const ForumPostCreateRequestSchema = ForumPostSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
}).extend({
  moderationState: ModerationStateSchema.default('visible'),
}).openapi('ForumPostCreateRequest');
export const ForumPostUpdateRequestSchema = ForumPostCreateRequestSchema.partial().openapi(
  'ForumPostUpdateRequest',
);

export const CommunityThreadCreateRequestSchema = z
  .object({
    languageId: ObjectIdStringSchema.optional(),
    lessonId: ObjectIdStringSchema.optional(),
    title: z.string().trim().min(1).max(180),
  })
  .strict()
  .superRefine((thread, context) => {
    if (!thread.languageId && !thread.lessonId) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'A community thread must be linked to a language or lesson.',
        path: ['languageId'],
      });
    }
  })
  .openapi('CommunityThreadCreateRequest', {
    description: 'Learner-created language or lesson discussion thread.',
  });

export const CommunityPostCreateRequestSchema = z
  .object({
    parentPostId: ObjectIdStringSchema.optional(),
    content: z.string().trim().min(1).max(5_000),
  })
  .strict()
  .openapi('CommunityPostCreateRequest', {
    description: 'Learner-created reply in a community thread.',
  });

export const ModerationUpdateRequestSchema = z
  .object({
    moderationState: ModerationStateSchema,
  })
  .strict()
  .openapi('ModerationUpdateRequest', {
    description: 'Staff moderation state change for community content.',
  });

export const EngagementListQuerySchema = PaginationQuerySchema.extend({
  learnerId: ObjectIdStringSchema.optional(),
  badgeId: ObjectIdStringSchema.optional(),
  recipientUserId: ObjectIdStringSchema.optional(),
  authorUserId: ObjectIdStringSchema.optional(),
  languageId: ObjectIdStringSchema.optional(),
  lessonId: ObjectIdStringSchema.optional(),
  threadId: ObjectIdStringSchema.optional(),
  type: NotificationTypeSchema.optional(),
  moderationState: ModerationStateSchema.optional(),
  status: ActivationStateSchema.optional(),
  unreadOnly: z.coerce.boolean().optional(),
}).openapi('EngagementListQuery', {
  description: 'Shared query shape for later engagement, notification, and community lists.',
});

export const NotificationListQuerySchema = PaginationQuerySchema.extend({
  type: NotificationTypeSchema.optional(),
  unreadOnly: z.coerce.boolean().optional(),
})
  .strict()
  .openapi('NotificationListQuery', {
    description: 'Authenticated notification inbox filters.',
  });

export const CommunityThreadListQuerySchema = PaginationQuerySchema.extend({
  languageId: ObjectIdStringSchema.optional(),
  lessonId: ObjectIdStringSchema.optional(),
  moderationState: ModerationStateSchema.optional(),
})
  .strict()
  .openapi('CommunityThreadListQuery', {
    description: 'Community thread list filters.',
  });

export const NotificationUnreadCountSchema = z
  .object({
    unreadCount: z.number().int().nonnegative(),
  })
  .openapi('NotificationUnreadCount', {
    description: 'Unread notification count for the authenticated user.',
  });

export const BadgeEnvelopeSchema = createSuccessEnvelopeSchema(BadgeSchema).openapi(
  'BadgeEnvelope',
);
export const BadgeListEnvelopeSchema = createPaginatedSuccessEnvelopeSchema(BadgeSchema).openapi(
  'BadgeListEnvelope',
);
export const UserBadgeEnvelopeSchema = createSuccessEnvelopeSchema(UserBadgeSchema).openapi(
  'UserBadgeEnvelope',
);
export const UserBadgeListEnvelopeSchema = createPaginatedSuccessEnvelopeSchema(
  UserBadgeSchema,
).openapi('UserBadgeListEnvelope');
export const NotificationEnvelopeSchema = createSuccessEnvelopeSchema(NotificationSchema).openapi(
  'NotificationEnvelope',
);
export const NotificationListEnvelopeSchema = createPaginatedSuccessEnvelopeSchema(
  NotificationSchema,
).openapi('NotificationListEnvelope');
export const NotificationUnreadCountEnvelopeSchema = createSuccessEnvelopeSchema(
  NotificationUnreadCountSchema,
).openapi('NotificationUnreadCountEnvelope');
export const ForumThreadEnvelopeSchema = createSuccessEnvelopeSchema(ForumThreadSchema).openapi(
  'ForumThreadEnvelope',
);
export const ForumThreadListEnvelopeSchema = createPaginatedSuccessEnvelopeSchema(
  ForumThreadSchema,
).openapi('ForumThreadListEnvelope');
export const ForumPostEnvelopeSchema = createSuccessEnvelopeSchema(ForumPostSchema).openapi(
  'ForumPostEnvelope',
);
export const ForumPostListEnvelopeSchema = createPaginatedSuccessEnvelopeSchema(
  ForumPostSchema,
).openapi('ForumPostListEnvelope');

export type EngagementSourceType = z.infer<typeof SourceTypeSchema>;
export type Badge = z.infer<typeof BadgeSchema>;
export type UserBadge = z.infer<typeof UserBadgeSchema>;
export type Notification = z.infer<typeof NotificationSchema>;
export type ForumThread = z.infer<typeof ForumThreadSchema>;
export type ForumPost = z.infer<typeof ForumPostSchema>;
export type EngagementListQuery = z.infer<typeof EngagementListQuerySchema>;
export type NotificationListQuery = z.infer<typeof NotificationListQuerySchema>;
export type CommunityThreadListQuery = z.infer<typeof CommunityThreadListQuerySchema>;
export type CommunityThreadCreateRequest = z.infer<
  typeof CommunityThreadCreateRequestSchema
>;
export type CommunityPostCreateRequest = z.infer<
  typeof CommunityPostCreateRequestSchema
>;
export type ModerationUpdateRequest = z.infer<typeof ModerationUpdateRequestSchema>;
