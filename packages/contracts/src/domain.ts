import { z } from 'zod';

import './openapi.js';

export const publishStates = ['draft', 'published', 'archived'] as const;
export const activationStates = ['active', 'inactive'] as const;
export const moderationStates = ['visible', 'hidden', 'flagged', 'removed'] as const;
export const exerciseTypes = [
  'multiple_choice',
  'text_input',
  'listening',
  'matching',
  'ordering',
] as const;
export const attemptStatuses = ['in_progress', 'submitted', 'scored', 'abandoned'] as const;
export const notificationTypes = [
  'lesson_completed',
  'quiz_result',
  'badge_awarded',
  'certificate_issued',
  'forum_reply',
  'content_alert',
] as const;
export const certificateStatuses = ['pending', 'issued', 'revoked'] as const;
export const mediaTypes = ['image', 'audio', 'file'] as const;

export const ObjectIdStringSchema = z.string().regex(/^[a-f\d]{24}$/i).openapi('ObjectIdString', {
  description: 'MongoDB ObjectId represented as a 24-character hexadecimal string.',
  example: '6804d0f4f89d4b82ce0f8b01',
});

export const IsoDateTimeStringSchema = z.string().datetime().openapi('IsoDateTimeString', {
  description: 'ISO 8601 datetime string.',
  example: '2026-04-20T12:34:56.000Z',
});

export const NullableIsoDateTimeStringSchema = IsoDateTimeStringSchema.nullable().openapi(
  'NullableIsoDateTimeString',
  {
    description: 'ISO 8601 datetime string, or null when the timestamp is not set.',
  },
);

export function createBoundedTextSchema(options: {
  min?: number;
  max: number;
  description?: string;
  example?: string;
}) {
  let schema = z.string().trim().max(options.max);

  if (options.min !== undefined) {
    schema = schema.min(options.min);
  }

  return schema.openapi({
    ...(options.description ? { description: options.description } : {}),
    ...(options.example ? { example: options.example } : {}),
  });
}

export const SlugSchema = z.string().trim().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).openapi(
  'Slug',
  {
    description: 'Lowercase URL-safe slug.',
    example: 'beginner-amharic',
  },
);

export const PublishStateSchema = z.enum(publishStates).openapi('PublishState', {
  description: 'Content publishing lifecycle state.',
  example: 'draft',
});
export const ActivationStateSchema = z.enum(activationStates).openapi('ActivationState', {
  description: 'Operational availability state for a resource.',
  example: 'active',
});
export const ModerationStateSchema = z.enum(moderationStates).openapi('ModerationState', {
  description: 'Moderation state for user-generated content.',
  example: 'visible',
});
export const ExerciseTypeSchema = z.enum(exerciseTypes).openapi('ExerciseType', {
  description: 'Supported v1 exercise interaction type.',
  example: 'multiple_choice',
});
export const AttemptStatusSchema = z.enum(attemptStatuses).openapi('AttemptStatus', {
  description: 'Lifecycle state for a learner attempt.',
  example: 'in_progress',
});
export const NotificationTypeSchema = z.enum(notificationTypes).openapi('NotificationType', {
  description: 'Supported in-app notification type.',
  example: 'badge_awarded',
});
export const CertificateStatusSchema = z.enum(certificateStatuses).openapi('CertificateStatus', {
  description: 'Certificate issuance lifecycle state.',
  example: 'issued',
});
export const MediaTypeSchema = z.enum(mediaTypes).openapi('MediaType', {
  description: 'Supported media reference type.',
  example: 'image',
});

export const ResourceMetadataSchema = z.object({
  id: ObjectIdStringSchema,
  createdAt: IsoDateTimeStringSchema,
  updatedAt: IsoDateTimeStringSchema,
  deletedAt: NullableIsoDateTimeStringSchema.optional(),
}).openapi('ResourceMetadata', {
  description: 'Standard metadata included on API resource DTOs.',
});

export const MediaReferenceSchema = z.object({
  type: MediaTypeSchema,
  url: z.string().trim().url().max(2_048).openapi({
    description: 'Resolvable URL or object-storage URL for the media asset.',
    example: 'https://cdn.example.com/media/audio/greeting.mp3',
  }),
  mimeType: z.string().trim().min(1).max(120).openapi({
    description: 'IANA media type for the referenced asset.',
    example: 'audio/mpeg',
  }),
  sizeBytes: z.number().int().positive().max(100_000_000).optional().openapi({
    description: 'Optional media size in bytes.',
    example: 128000,
  }),
  durationSeconds: z.number().positive().max(86_400).optional().openapi({
    description: 'Optional duration for time-based media.',
    example: 12.4,
  }),
  width: z.number().int().positive().max(20_000).optional().openapi({
    description: 'Optional image or video width in pixels.',
    example: 1280,
  }),
  height: z.number().int().positive().max(20_000).optional().openapi({
    description: 'Optional image or video height in pixels.',
    example: 720,
  }),
  altText: z.string().trim().max(240).optional().openapi({
    description: 'Accessible description for visual media.',
    example: 'A handwritten Fidel character chart.',
  }),
  caption: z.string().trim().max(500).optional().openapi({
    description: 'Optional learner-facing caption.',
    example: 'Listen to the greeting and repeat it aloud.',
  }),
}).openapi('MediaReference', {
  description: 'Bounded metadata for an externally stored media asset.',
});

export const ImageMediaReferenceSchema = MediaReferenceSchema.extend({
  type: z.literal('image'),
  altText: z.string().trim().min(1).max(240),
}).openapi('ImageMediaReference', {
  description: 'Image media reference with required accessibility text.',
});

export const AudioMediaReferenceSchema = MediaReferenceSchema.extend({
  type: z.literal('audio'),
  durationSeconds: z.number().positive().max(86_400),
}).openapi('AudioMediaReference', {
  description: 'Audio media reference with required duration.',
});

export const FileMediaReferenceSchema = MediaReferenceSchema.extend({
  type: z.literal('file'),
}).openapi('FileMediaReference', {
  description: 'Generic file media reference.',
});

export const TypedMediaReferenceSchema = z.discriminatedUnion('type', [
  ImageMediaReferenceSchema,
  AudioMediaReferenceSchema,
  FileMediaReferenceSchema,
]).openapi('TypedMediaReference', {
  description: 'Media reference with type-specific required metadata.',
});

export type PublishState = z.infer<typeof PublishStateSchema>;
export type ActivationState = z.infer<typeof ActivationStateSchema>;
export type ModerationState = z.infer<typeof ModerationStateSchema>;
export type ExerciseType = z.infer<typeof ExerciseTypeSchema>;
export type AttemptStatus = z.infer<typeof AttemptStatusSchema>;
export type NotificationType = z.infer<typeof NotificationTypeSchema>;
export type CertificateStatus = z.infer<typeof CertificateStatusSchema>;
export type MediaType = z.infer<typeof MediaTypeSchema>;
export type ResourceMetadata = z.infer<typeof ResourceMetadataSchema>;
export type MediaReference = z.infer<typeof MediaReferenceSchema>;
export type TypedMediaReference = z.infer<typeof TypedMediaReferenceSchema>;
