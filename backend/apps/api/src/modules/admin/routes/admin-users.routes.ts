import { Router, type Router as ExpressRouter } from 'express';

import {
  AdminCreateUserRequestSchema,
  AdminSuspendUserRequestSchema,
  AdminUpdateUserRequestSchema,
  type AdminUserListQuery,
  AdminUserListQuerySchema,
  OtherSessionsRevocationResponseSchema,
} from '@lingo/contracts';

import { parseObjectIdParam } from '../../../lib/http/object-id.js';
import { sendSuccess } from '../../../lib/http/response.js';
import { requireRole } from '../../../middleware/require-role.middleware.js';
import { validateRequest } from '../../../middleware/validate.middleware.js';
import {
  createAdminUser,
  getAdminUser,
  listAdminUsers,
  reactivateAdminUser,
  revokeAdminUserSessions,
  suspendAdminUser,
  updateAdminUser,
} from '../services/admin-users.service.js';

export const adminUsersRouter: ExpressRouter = Router();

function getMetadata(requestId: string) {
  return { requestId };
}

adminUsersRouter.use(requireRole(['system_admin']));

adminUsersRouter.get(
  '/',
  validateRequest(AdminUserListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const users = await listAdminUsers(
        request.query as unknown as AdminUserListQuery,
      );

      return sendSuccess(response, users, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

adminUsersRouter.post(
  '/',
  validateRequest(AdminCreateUserRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const user = await createAdminUser(
        request.auth!.userId,
        request.body,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(response.status(201), user, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

adminUsersRouter.get('/:userId', async (request, response, next) => {
  try {
    const userId = parseObjectIdParam(request.params, 'userId');
    const user = await getAdminUser(userId);

    return sendSuccess(response, user, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

adminUsersRouter.patch(
  '/:userId',
  validateRequest(AdminUpdateUserRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const userId = parseObjectIdParam(request.params, 'userId');
      const user = await updateAdminUser(
        request.auth!.userId,
        userId,
        request.body,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(response, user, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

adminUsersRouter.post(
  '/:userId/suspend',
  validateRequest(AdminSuspendUserRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const userId = parseObjectIdParam(request.params, 'userId');
      const user = await suspendAdminUser(
        request.auth!.userId,
        userId,
        request.body.reason,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(response, user, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

adminUsersRouter.post(
  '/:userId/reactivate',
  async (request, response, next) => {
    try {
      const userId = parseObjectIdParam(request.params, 'userId');
      const user = await reactivateAdminUser(
        request.auth!.userId,
        userId,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(response, user, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

adminUsersRouter.post(
  '/:userId/sessions/revoke',
  async (request, response, next) => {
    try {
      const userId = parseObjectIdParam(request.params, 'userId');
      const result = await revokeAdminUserSessions(
        request.auth!.userId,
        userId,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(
        response,
        OtherSessionsRevocationResponseSchema.parse(result),
        {
          requestId: request.requestContext.requestId,
        },
      );
    } catch (error) {
      return next(error);
    }
  },
);
