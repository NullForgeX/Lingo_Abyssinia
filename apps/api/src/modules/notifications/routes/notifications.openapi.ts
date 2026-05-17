import {
  NotificationEnvelopeSchema,
  NotificationListEnvelopeSchema,
  NotificationListQuerySchema,
  NotificationUnreadCountEnvelopeSchema,
  ObjectIdStringSchema,
} from '@lingo/contracts';
import { z } from 'zod';

import {
  createJsonResponse,
  type OpenApiContext,
} from '../../../openapi/common.js';
import { registerRouteDoc } from '../../../openapi/route-doc.js';

const notificationParamsSchema = z.object({
  notificationId: ObjectIdStringSchema,
});

export function registerNotificationsOpenApi(context: OpenApiContext) {
  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/notifications',
    operationId: 'listUserNotifications',
    summary: 'List notifications',
    description: 'Lists notification inbox items for the authenticated user.',
    tags: ['Notifications'],
    security: context.security.accessTokenCookie,
    request: { query: NotificationListQuerySchema },
    responses: {
      200: createJsonResponse(
        'Notifications returned successfully.',
        NotificationListEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/notifications/unread-count',
    operationId: 'getUnreadNotificationCount',
    summary: 'Get unread notification count',
    description: 'Returns unread notification count for the authenticated user.',
    tags: ['Notifications'],
    security: context.security.accessTokenCookie,
    responses: {
      200: createJsonResponse(
        'Unread count returned successfully.',
        NotificationUnreadCountEnvelopeSchema,
      ),
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/notifications/read-all',
    operationId: 'markAllNotificationsRead',
    summary: 'Mark all notifications read',
    description: 'Idempotently marks all authenticated-user notifications as read.',
    tags: ['Notifications'],
    security: context.security.accessTokenCookie,
    responses: {
      200: createJsonResponse(
        'Notifications marked read successfully.',
        NotificationUnreadCountEnvelopeSchema,
      ),
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/notifications/{notificationId}/read',
    operationId: 'markNotificationRead',
    summary: 'Mark notification read',
    description: 'Idempotently marks one authenticated-user notification as read.',
    tags: ['Notifications'],
    security: context.security.accessTokenCookie,
    request: { params: notificationParamsSchema },
    responses: {
      200: createJsonResponse(
        'Notification marked read successfully.',
        NotificationEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });
}
