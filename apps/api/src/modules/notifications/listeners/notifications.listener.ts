import { eventBus, AppEventKeys } from '../../../lib/events/event-bus.js';
import { NotificationsService } from '../services/notifications.service.js';
import { createLogger } from '@lingo/logger';

const logger = createLogger('api.notifications.listener');

export function registerNotificationListeners() {
  logger.info('Registering notification event listeners');

  // Listen to User Signup and trigger a Recommendation Notification
  eventBus.on(AppEventKeys.USER_SIGNED_UP, async (payload) => {
    try {
      await NotificationsService.createNotification({
        recipientId: payload.userId,
        type: 'recommendation',
        title: 'Welcome to Lingo-Abyssinia!',
        message: 'We recommend starting with the Alphabet lesson to build your foundation.',
        payload: {
          recommendedAction: 'START_ALPHABET_LESSON',
        },
      });
      logger.info(`Successfully created welcome notification for user ${payload.userId}`);
    } catch (error) {
      logger.error('Failed to create welcome notification', { error, payload });
    }
  });

  // Example: Listen for lesson completion
  eventBus.on(AppEventKeys.LESSON_COMPLETED, async (payload) => {
    try {
      await NotificationsService.createNotification({
        recipientId: payload.userId,
        type: 'achievement',
        title: 'Lesson Completed!',
        message: `Great job completing lesson ${payload.lessonId}. Keep up the momentum!`,
        payload: {
          lessonId: payload.lessonId,
          score: payload.score,
        },
      });
    } catch (error) {
      logger.error('Failed to create lesson completion notification', { error, payload });
    }
  });

  // Example: Listen for community reply
  eventBus.on(AppEventKeys.COMMUNITY_REPLY, async (payload) => {
    try {
      // Don't notify the user if they replied to their own thread
      if (payload.actorId === payload.threadOwnerId) return;

      await NotificationsService.createNotification({
        recipientId: payload.threadOwnerId,
        type: 'community_reply',
        title: 'New Reply',
        message: 'Someone replied to your community thread.',
        payload: {
          threadId: payload.threadId,
          replyId: payload.replyId,
        },
      });
    } catch (error) {
      logger.error('Failed to create community reply notification', { error, payload });
    }
  });
}
