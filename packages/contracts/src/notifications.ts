import { z } from 'zod';

export const NotificationTypeSchema = z.enum([
  'system_alert',
  'recommendation',
  'community_reply',
  'achievement',
]);

export type NotificationType = z.infer<typeof NotificationTypeSchema>;

export const NotificationPayloadSchema = z.record(z.unknown()).optional();

export const NotificationSchema = z.object({
  id: z.string(),
  recipientId: z.string(),
  type: NotificationTypeSchema,
  title: z.string(),
  message: z.string(),
  payload: NotificationPayloadSchema,
  readAt: z.string().datetime().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type Notification = z.infer<typeof NotificationSchema>;

export const CreateNotificationSchema = z.object({
  recipientId: z.string(),
  type: NotificationTypeSchema,
  title: z.string(),
  message: z.string(),
  payload: NotificationPayloadSchema,
});

export type CreateNotificationParams = z.infer<typeof CreateNotificationSchema>;
