import { Router, type Router as ExpressRouter } from 'express';

import { NotificationListQuerySchema } from '@lingo/contracts';

import { parseObjectIdParam } from '../../../lib/http/object-id.js';
import { sendSuccess } from '../../../lib/http/response.js';
import { requireRole } from '../../../middleware/require-role.middleware.js';
import { validateRequest } from '../../../middleware/validate.middleware.js';
import {
  getUnreadNotificationCount,
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notifications.service.js';

export const notificationsRouter: ExpressRouter = Router();

notificationsRouter.use(requireRole(['learner', 'content_manager', 'system_admin']));

notificationsRouter.get(
  '/',
  validateRequest(NotificationListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const notifications = await listUserNotifications(
        request.auth!.userId,
        NotificationListQuerySchema.parse(request.query),
      );

      return sendSuccess(response, notifications, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

notificationsRouter.get('/unread-count', async (request, response, next) => {
  try {
    const unreadCount = await getUnreadNotificationCount(request.auth!.userId);

    return sendSuccess(response, unreadCount, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

notificationsRouter.post('/read-all', async (request, response, next) => {
  try {
    const unreadCount = await markAllNotificationsRead(request.auth!.userId);

    return sendSuccess(response, unreadCount, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

notificationsRouter.post(
  '/:notificationId/read',
  async (request, response, next) => {
    try {
      const notificationId = parseObjectIdParam(
        request.params,
        'notificationId',
      );
      const notification = await markNotificationRead(
        request.auth!.userId,
        notificationId,
      );

      return sendSuccess(response, notification, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);
