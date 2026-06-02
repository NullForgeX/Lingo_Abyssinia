import {
  CommunityPostCreateRequestSchema,
  CommunityThreadCreateRequestSchema,
  CommunityThreadListQuerySchema,
  ForumPostEnvelopeSchema,
  ForumPostListEnvelopeSchema,
  ForumThreadEnvelopeSchema,
  ForumThreadListEnvelopeSchema,
  ModerationUpdateRequestSchema,
  ObjectIdStringSchema,
} from '@lingo/contracts';
import { z } from 'zod';

import {
  createJsonContent,
  createJsonResponse,
  type OpenApiContext,
} from '../../../openapi/common.js';
import { registerRouteDoc } from '../../../openapi/route-doc.js';

const threadParamsSchema = z.object({ threadId: ObjectIdStringSchema });
const postParamsSchema = z.object({ postId: ObjectIdStringSchema });

export function registerCommunityOpenApi(context: OpenApiContext) {
  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/community/threads',
    operationId: 'listCommunityThreads',
    summary: 'List community threads',
    description: 'Lists visible language or lesson discussion threads.',
    tags: ['Community'],
    security: context.security.accessTokenCookie,
    request: { query: CommunityThreadListQuerySchema },
    responses: {
      200: createJsonResponse('Threads returned successfully.', ForumThreadListEnvelopeSchema),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/community/threads',
    operationId: 'createCommunityThread',
    summary: 'Create community thread',
    description: 'Creates a learner-authored language or lesson discussion thread.',
    tags: ['Community'],
    security: context.security.accessTokenCookie,
    request: {
      body: { content: createJsonContent(CommunityThreadCreateRequestSchema) },
    },
    responses: {
      201: createJsonResponse('Thread created successfully.', ForumThreadEnvelopeSchema),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/community/threads/{threadId}',
    operationId: 'getCommunityThread',
    summary: 'Get community thread',
    description: 'Returns a visible community thread.',
    tags: ['Community'],
    security: context.security.accessTokenCookie,
    request: { params: threadParamsSchema },
    responses: {
      200: createJsonResponse('Thread returned successfully.', ForumThreadEnvelopeSchema),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/community/threads/{threadId}/posts',
    operationId: 'listCommunityThreadPosts',
    summary: 'List thread replies',
    description: 'Lists visible replies in a community thread.',
    tags: ['Community'],
    security: context.security.accessTokenCookie,
    request: {
      params: threadParamsSchema,
      query: CommunityThreadListQuerySchema,
    },
    responses: {
      200: createJsonResponse('Replies returned successfully.', ForumPostListEnvelopeSchema),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/community/threads/{threadId}/posts',
    operationId: 'createCommunityThreadPost',
    summary: 'Create thread reply',
    description: 'Creates a learner-authored reply in a visible community thread.',
    tags: ['Community'],
    security: context.security.accessTokenCookie,
    request: {
      params: threadParamsSchema,
      body: { content: createJsonContent(CommunityPostCreateRequestSchema) },
    },
    responses: {
      201: createJsonResponse('Reply created successfully.', ForumPostEnvelopeSchema),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      409: context.errorResponses['409'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/community/threads/{threadId}/moderation',
    operationId: 'moderateCommunityThread',
    summary: 'Moderate community thread',
    description: 'Changes a thread moderation state. Staff only.',
    tags: ['Community'],
    security: context.security.accessTokenCookie,
    request: {
      params: threadParamsSchema,
      body: { content: createJsonContent(ModerationUpdateRequestSchema) },
    },
    responses: {
      200: createJsonResponse('Thread moderated successfully.', ForumThreadEnvelopeSchema),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/community/posts/{postId}/moderation',
    operationId: 'moderateCommunityPost',
    summary: 'Moderate community reply',
    description: 'Changes a reply moderation state. Staff only.',
    tags: ['Community'],
    security: context.security.accessTokenCookie,
    request: {
      params: postParamsSchema,
      body: { content: createJsonContent(ModerationUpdateRequestSchema) },
    },
    responses: {
      200: createJsonResponse('Reply moderated successfully.', ForumPostEnvelopeSchema),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });
}
