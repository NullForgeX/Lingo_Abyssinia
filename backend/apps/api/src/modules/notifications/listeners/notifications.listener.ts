import { createLogger } from '@lingo/logger';

import { eventBus, AppEventKeys } from '../../../lib/events/event-bus.js';
import { createNotification } from '../services/notifications.service.js';

const logger = createLogger('api.notifications.listener');
let listenersRegistered = false;

export function registerNotificationListeners() {
  if (listenersRegistered) {
    return;
  }

  listenersRegistered = true;
  logger.info('Registering notification event listeners');

  eventBus.on(AppEventKeys.QUIZ_RESULT, async (payload) => {
    try {
      await createNotification({
        recipientUserId: payload.userId,
        type: 'quiz_result',
        sourceType: 'quiz_attempt',
        sourceId: payload.attemptId,
        summary: {
          title: 'Quiz result ready',
          body: `You scored ${payload.percentage}% on your lesson attempt.`,
          actionUrl: `/learning/attempts/${payload.attemptId}/result`,
        },
      });
    } catch (error) {
      logger.error('Failed to create quiz result notification', {
        error,
        payload,
      });
    }
  });

  eventBus.on(AppEventKeys.BADGE_AWARDED, async (payload) => {
    try {
      await createNotification({
        recipientUserId: payload.userId,
        type: 'badge_awarded',
        sourceType: 'badge',
        sourceId: payload.badgeId,
        summary: {
          title: 'Badge awarded',
          body: `You earned the ${payload.badgeName} badge.`,
          actionUrl: '/learning/badges',
        },
      });
    } catch (error) {
      logger.error('Failed to create badge notification', { error, payload });
    }
  });

  eventBus.on(AppEventKeys.CERTIFICATE_ISSUED, async (payload) => {
    try {
      await createNotification({
        recipientUserId: payload.userId,
        type: 'certificate_issued',
        sourceType: 'certificate',
        sourceId: payload.certificateId,
        summary: {
          title: 'Certificate issued',
          body: 'Your language completion certificate is ready.',
          actionUrl: `/learning/certificates/${payload.certificateId}`,
        },
      });
    } catch (error) {
      logger.error('Failed to create certificate notification', {
        error,
        payload,
      });
    }
  });

  eventBus.on(AppEventKeys.COMMUNITY_REPLY, async (payload) => {
    try {
      await createNotification({
        recipientUserId: payload.threadOwnerId,
        actorUserId: payload.actorId,
        type: 'forum_reply',
        sourceType: 'forum_post',
        sourceId: payload.replyId,
        summary: {
          title: 'New reply',
          body: 'Someone replied to your discussion.',
          actionUrl: `/community/threads/${payload.threadId}`,
        },
      });
    } catch (error) {
      logger.error('Failed to create forum reply notification', {
        error,
        payload,
      });
    }
  });
}
