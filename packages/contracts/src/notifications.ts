import { z } from 'zod';

export const LegacyNotificationTypeSchema = z.enum([
  'system_alert',
  'recommendation',
  'community_reply',
  'achievement',
]);

export type LegacyNotificationType = z.infer<typeof LegacyNotificationTypeSchema>;

export const LegacyNotificationPayloadSchema = z.record(z.unknown()).optional();

export const LegacyNotificationSchema = z.object({
  id: z.string(),
  recipientId: z.string(),
  type: LegacyNotificationTypeSchema,
  title: z.string(),
  message: z.string(),
  payload: LegacyNotificationPayloadSchema,
  readAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type LegacyNotification = z.infer<typeof LegacyNotificationSchema>;

export const LegacyCreateNotificationSchema = z.object({
  recipientId: z.string(),
  type: LegacyNotificationTypeSchema,
  title: z.string(),
  message: z.string(),
  payload: LegacyNotificationPayloadSchema,
});

export type LegacyCreateNotificationParams = z.infer<
  typeof LegacyCreateNotificationSchema
>;
