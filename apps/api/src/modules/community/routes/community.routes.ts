import { Router, type Router as ExpressRouter } from 'express';

import {
  CommunityPostCreateRequestSchema,
  CommunityThreadCreateRequestSchema,
  CommunityThreadListQuerySchema,
  ModerationUpdateRequestSchema,
} from '@lingo/contracts';

import { parseObjectIdParam } from '../../../lib/http/object-id.js';
import { sendSuccess } from '../../../lib/http/response.js';
import { requireRole } from '../../../middleware/require-role.middleware.js';
import { validateRequest } from '../../../middleware/validate.middleware.js';
import {
  createCommunityThread,
  createCommunityThreadPost,
  getCommunityThread,
  listCommunityThreadPosts,
  listCommunityThreads,
  moderateCommunityPost,
  moderateCommunityThread,
} from '../services/community.service.js';

export const communityRouter: ExpressRouter = Router();

communityRouter.use(requireRole(['learner', 'content_manager', 'system_admin']));

communityRouter.get(
  '/threads',
  validateRequest(CommunityThreadListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const threads = await listCommunityThreads(
        CommunityThreadListQuerySchema.parse(request.query),
      );

      return sendSuccess(response, threads, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

communityRouter.post(
  '/threads',
  requireRole(['learner']),
  validateRequest(CommunityThreadCreateRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const thread = await createCommunityThread(
        request.auth!.userId,
        request.body,
      );

      return sendSuccess(response.status(201), thread, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

communityRouter.get('/threads/:threadId', async (request, response, next) => {
  try {
    const threadId = parseObjectIdParam(request.params, 'threadId');
    const thread = await getCommunityThread(threadId);

    return sendSuccess(response, thread, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

communityRouter.get(
  '/threads/:threadId/posts',
  validateRequest(CommunityThreadListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const threadId = parseObjectIdParam(request.params, 'threadId');
      const posts = await listCommunityThreadPosts(
        threadId,
        CommunityThreadListQuerySchema.parse(request.query),
      );

      return sendSuccess(response, posts, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

communityRouter.post(
  '/threads/:threadId/posts',
  requireRole(['learner']),
  validateRequest(CommunityPostCreateRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const threadId = parseObjectIdParam(request.params, 'threadId');
      const post = await createCommunityThreadPost(
        request.auth!.userId,
        threadId,
        request.body,
      );

      return sendSuccess(response.status(201), post, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

communityRouter.post(
  '/threads/:threadId/moderation',
  requireRole(['content_manager', 'system_admin']),
  validateRequest(ModerationUpdateRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const threadId = parseObjectIdParam(request.params, 'threadId');
      const thread = await moderateCommunityThread(
        request.auth!.userId,
        threadId,
        request.body,
      );

      return sendSuccess(response, thread, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

communityRouter.post(
  '/posts/:postId/moderation',
  requireRole(['content_manager', 'system_admin']),
  validateRequest(ModerationUpdateRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const postId = parseObjectIdParam(request.params, 'postId');
      const post = await moderateCommunityPost(
        request.auth!.userId,
        postId,
        request.body,
      );

      return sendSuccess(response, post, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);
