import { NotificationModel } from '@lingo/database';
import type {
  LegacyCreateNotificationParams,
  LegacyNotification,
  LegacyNotificationType,
} from '@lingo/contracts';
import { createLogger } from '@lingo/logger';

const logger = createLogger('api.notifications.service');

export class NotificationsService {
  /**
   * Create a new notification for a user.
   */
  static async createNotification(
    params: LegacyCreateNotificationParams,
  ): Promise<LegacyNotification> {
    logger.info(`Creating notification for ${params.recipientId}`, { type: params.type });

    const doc = await NotificationModel.create({
      recipientId: params.recipientId,
      type: params.type,
      title: params.title,
      message: params.message,
      payload: params.payload,
    });

    return {
      id: doc._id.toString(),
      recipientId: doc.recipientId.toString(),
      type: doc.type as LegacyNotificationType,
      title: doc.title,
      message: doc.message,
      payload: doc.payload,
      readAt: doc.readAt ? doc.readAt.toISOString() : null,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
    };
  }

  /**
   * Fetch notifications for a specific user.
   */
  static async getUserNotifications(userId: string): Promise<LegacyNotification[]> {
    const docs = await NotificationModel.find({ recipientId: userId }).sort({ createdAt: -1 });
    return docs.map((doc) => ({
      id: doc._id.toString(),
      recipientId: doc.recipientId.toString(),
      type: doc.type as LegacyNotificationType,
      title: doc.title,
      message: doc.message,
      payload: doc.payload,
      readAt: doc.readAt ? doc.readAt.toISOString() : null,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
    }));
  }
}
