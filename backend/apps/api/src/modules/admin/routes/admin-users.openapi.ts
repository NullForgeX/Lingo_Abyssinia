import {
  AdminCreateUserRequestSchema,
  AdminSuspendUserRequestSchema,
  AdminUpdateUserRequestSchema,
  AdminUserEnvelopeSchema,
  AdminUserListEnvelopeSchema,
  ObjectIdStringSchema,
  OtherSessionsRevocationResponseEnvelopeSchema,
} from '@lingo/contracts';
import { z } from 'zod';

import {
  createJsonResponse,
  type OpenApiContext,
} from '../../../openapi/common.js';
import { registerRouteDoc } from '../../../openapi/route-doc.js';

export function registerAdminUsersOpenApi(context: OpenApiContext) {
  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/admin/users',
    operationId: 'listAdminUsers',
    summary: 'List users for admin management',
    description:
      'Lists users with role, status, search, pagination, and sort filters. Restricted to system admins.',
    tags: ['Admin'],
    security: context.security.accessTokenCookie,
    responses: {
      200: createJsonResponse(
        'Users returned successfully.',
        AdminUserListEnvelopeSchema,
      ),
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/admin/users',
    operationId: 'createAdminUser',
    summary: 'Create a user account',
    description:
      'Creates a user account with an admin-selected role and status. Restricted to system admins.',
    tags: ['Admin'],
    security: context.security.accessTokenCookie,
    request: {
      body: {
        required: true,
        content: {
          'application/json': {
            schema: AdminCreateUserRequestSchema,
          },
        },
      },
    },
    responses: {
      201: createJsonResponse(
        'User created successfully.',
        AdminUserEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      409: context.errorResponses['409'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/admin/users/{userId}',
    operationId: 'getAdminUser',
    summary: 'Get a user account',
    description:
      'Returns a sanitized user detail record. Restricted to system admins.',
    tags: ['Admin'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        userId: ObjectIdStringSchema,
      }),
    },
    responses: {
      200: createJsonResponse(
        'User returned successfully.',
        AdminUserEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'patch',
    path: '/api/v1/admin/users/{userId}',
    operationId: 'updateAdminUser',
    summary: 'Update a user account',
    description:
      'Updates sanitized profile fields, role, and status for a user account. Restricted to system admins.',
    tags: ['Admin'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        userId: ObjectIdStringSchema,
      }),
      body: {
        required: true,
        content: {
          'application/json': {
            schema: AdminUpdateUserRequestSchema,
          },
        },
      },
    },
    responses: {
      200: createJsonResponse(
        'User updated successfully.',
        AdminUserEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/admin/users/{userId}/suspend',
    operationId: 'suspendAdminUser',
    summary: 'Suspend a user account',
    description:
      'Suspends a user account and revokes active sessions. Restricted to system admins.',
    tags: ['Admin'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        userId: ObjectIdStringSchema,
      }),
      body: {
        required: false,
        content: {
          'application/json': {
            schema: AdminSuspendUserRequestSchema,
          },
        },
      },
    },
    responses: {
      200: createJsonResponse(
        'User suspended successfully.',
        AdminUserEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/admin/users/{userId}/reactivate',
    operationId: 'reactivateAdminUser',
    summary: 'Reactivate a user account',
    description:
      'Reactivates a suspended user account. Restricted to system admins.',
    tags: ['Admin'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        userId: ObjectIdStringSchema,
      }),
    },
    responses: {
      200: createJsonResponse(
        'User reactivated successfully.',
        AdminUserEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/admin/users/{userId}/sessions/revoke',
    operationId: 'revokeAdminUserSessions',
    summary: 'Revoke a user account sessions',
    description:
      'Revokes active sessions for a user account. Restricted to system admins.',
    tags: ['Admin'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        userId: ObjectIdStringSchema,
      }),
    },
    responses: {
      200: createJsonResponse(
        'User sessions revoked successfully.',
        OtherSessionsRevocationResponseEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });
}
