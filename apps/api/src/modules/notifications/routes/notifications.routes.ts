import { Router, type Router as ExpressRouter } from 'express';
import { requireRole } from '../../../middleware/require-role.middleware.js';
import { sendSuccess } from '../../../lib/http/response.js';
import { NotificationsService } from '../services/notifications.service.js';
import { eventBus, AppEventKeys } from '../../../lib/events/event-bus.js';

export const notificationsRouter: ExpressRouter = Router();

notificationsRouter.get(
  '/',
  requireRole(['learner', 'content_manager', 'system_admin']),
  async (req, res, next) => {
    try {
      // The requireRole middleware guarantees req.auth is populated
      const userId = req.auth!.userId;
      
      const notifications = await NotificationsService.getUserNotifications(userId);
      sendSuccess(res, notifications);
    } catch (error) {
      next(error);
    }
  }
);

// --- TEST ROUTE: Remove or disable this in production ---
notificationsRouter.post(
  '/test-trigger',
  requireRole(['learner', 'content_manager', 'system_admin']),
  (req, res) => {
    const userId = req.auth!.userId;
    
    // Simulate a signup event for the authenticated user
    eventBus.emit(AppEventKeys.USER_SIGNED_UP, {
      userId: userId,
      email: 'postman-test@example.com',
      timestamp: new Date().toISOString(),
    });

    sendSuccess(res, { message: 'USER_SIGNED_UP event triggered successfully!' });
  }
);
