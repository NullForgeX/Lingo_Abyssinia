import {
  AccountSessionListEnvelopeSchema,
  CurrentUserEnvelopeSchema,
  LoginRequestInputSchema,
  LogoutResponseEnvelopeSchema,
  ObjectIdStringSchema,
  OtherSessionsRevocationResponseEnvelopeSchema,
  PasswordChangeRequestSchema,
  PasswordChangeResponseEnvelopeSchema,
  PasswordResetConfirmRequestSchema,
  PasswordResetConfirmResponseEnvelopeSchema,
  PasswordResetRequestInputSchema,
  PasswordResetRequestResponseEnvelopeSchema,
  RegisterRequestInputSchema,
  SessionRevocationResponseEnvelopeSchema,
  UserProfileEnvelopeSchema,
  UserProfileUpdateRequestSchema,
} from '@lingo/contracts';
import { AuthSessionEnvelopeSchema } from '@lingo/contracts';
import { z } from 'zod';

import {
  createJsonResponse,
  type OpenApiContext,
} from '../../../openapi/common.js';
import { registerRouteDoc } from '../../../openapi/route-doc.js';

export function registerAuthOpenApi(context: OpenApiContext) {
  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/auth/register',
    operationId: 'registerUser',
    summary: 'Register a learner account',
    description:
      'Creates a learner account, starts a new session, and sets the `lingo_access_token` and `lingo_refresh_token` cookies. Rate limited to 10 requests per minute.',
    tags: ['Auth'],
    request: {
      body: {
        required: true,
        content: {
          'application/json': {
            schema: RegisterRequestInputSchema,
          },
        },
      },
    },
    responses: {
      200: createJsonResponse(
        'Learner account created successfully.',
        AuthSessionEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      409: context.errorResponses['409'],
      429: context.errorResponses['429'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/auth/login',
    operationId: 'loginUser',
    summary: 'Log in with email and password',
    description:
      'Authenticates an existing user, creates a session, and sets the `lingo_access_token` and `lingo_refresh_token` cookies. Rate limited to 10 requests per minute.',
    tags: ['Auth'],
    request: {
      body: {
        required: true,
        content: {
          'application/json': {
            schema: LoginRequestInputSchema,
          },
        },
      },
    },
    responses: {
      200: createJsonResponse(
        'Login completed successfully.',
        AuthSessionEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      429: context.errorResponses['429'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/auth/refresh',
    operationId: 'refreshUserSession',
    summary: 'Refresh the current auth session',
    description:
      'Rotates the current refresh-token session and sets fresh auth cookies. Requires the `lingo_refresh_token` cookie.',
    tags: ['Auth'],
    security: context.security.refreshTokenCookie,
    responses: {
      200: createJsonResponse(
        'Session refreshed successfully.',
        AuthSessionEnvelopeSchema,
      ),
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/auth/logout',
    operationId: 'logoutUser',
    summary: 'Log out the current session',
    description:
      'Revokes the current session when possible and clears both auth cookies. Works best when the request includes the existing auth cookies.',
    tags: ['Auth'],
    responses: {
      200: createJsonResponse(
        'Logout completed successfully.',
        LogoutResponseEnvelopeSchema,
      ),
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/auth/me',
    operationId: 'getCurrentUser',
    summary: 'Get the current authenticated user',
    description:
      'Returns the currently authenticated user resolved from the `lingo_access_token` cookie.',
    tags: ['Auth'],
    security: context.security.accessTokenCookie,
    responses: {
      200: createJsonResponse(
        'Authenticated user returned successfully.',
        CurrentUserEnvelopeSchema,
      ),
      401: context.errorResponses['401'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/auth/profile',
    operationId: 'getUserProfile',
    summary: 'Get the current user profile',
    description:
      'Returns the authenticated user profile and account preferences for account pages.',
    tags: ['Auth'],
    security: context.security.accessTokenCookie,
    responses: {
      200: createJsonResponse(
        'Authenticated profile returned successfully.',
        UserProfileEnvelopeSchema,
      ),
      401: context.errorResponses['401'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'patch',
    path: '/api/v1/auth/profile',
    operationId: 'updateUserProfile',
    summary: 'Update the current user profile',
    description:
      'Updates self-service profile fields such as display name, avatar metadata, bio, preferred language, learning goal, and timezone.',
    tags: ['Auth'],
    security: context.security.accessTokenCookie,
    request: {
      body: {
        required: true,
        content: {
          'application/json': {
            schema: UserProfileUpdateRequestSchema,
          },
        },
      },
    },
    responses: {
      200: createJsonResponse(
        'Profile updated successfully.',
        UserProfileEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/auth/password/change',
    operationId: 'changePassword',
    summary: 'Change the current account password',
    description:
      'Changes the authenticated user password after verifying the current password, revokes active sessions, and clears auth cookies. Rate limited to 5 requests per minute.',
    tags: ['Auth'],
    security: context.security.accessTokenCookie,
    request: {
      body: {
        required: true,
        content: {
          'application/json': {
            schema: PasswordChangeRequestSchema,
          },
        },
      },
    },
    responses: {
      200: createJsonResponse(
        'Password changed successfully.',
        PasswordChangeResponseEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      429: context.errorResponses['429'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/auth/sessions',
    operationId: 'listAccountSessions',
    summary: 'List account sessions',
    description:
      'Returns sanitized sessions owned by the authenticated account for cross-device session management.',
    tags: ['Auth'],
    security: context.security.accessTokenCookie,
    responses: {
      200: createJsonResponse(
        'Account sessions returned successfully.',
        AccountSessionListEnvelopeSchema,
      ),
      401: context.errorResponses['401'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'delete',
    path: '/api/v1/auth/sessions/others',
    operationId: 'revokeOtherAccountSessions',
    summary: 'Revoke other account sessions',
    description:
      'Revokes active sessions owned by the authenticated account except the current session.',
    tags: ['Auth'],
    security: context.security.accessTokenCookie,
    responses: {
      200: createJsonResponse(
        'Other sessions revoked successfully.',
        OtherSessionsRevocationResponseEnvelopeSchema,
      ),
      401: context.errorResponses['401'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'delete',
    path: '/api/v1/auth/sessions/{sessionId}',
    operationId: 'revokeAccountSession',
    summary: 'Revoke an account session',
    description:
      'Revokes a session owned by the authenticated account. Revoking the current session also clears auth cookies.',
    tags: ['Auth'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        sessionId: ObjectIdStringSchema,
      }),
    },
    responses: {
      200: createJsonResponse(
        'Session revoked successfully.',
        SessionRevocationResponseEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/auth/password-reset/request',
    operationId: 'requestPasswordReset',
    summary: 'Start the password reset flow',
    description:
      'Accepts an email address and always returns success for valid input to prevent account enumeration. Rate limited to 5 requests per minute.',
    tags: ['Auth'],
    request: {
      body: {
        required: true,
        content: {
          'application/json': {
            schema: PasswordResetRequestInputSchema,
          },
        },
      },
    },
    responses: {
      200: createJsonResponse(
        'Password reset request accepted.',
        PasswordResetRequestResponseEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      429: context.errorResponses['429'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/auth/password-reset/confirm',
    operationId: 'confirmPasswordReset',
    summary: 'Complete the password reset flow',
    description:
      'Consumes a password reset token, updates the password, revokes active sessions, and clears auth cookies. Rate limited to 5 requests per minute.',
    tags: ['Auth'],
    request: {
      body: {
        required: true,
        content: {
          'application/json': {
            schema: PasswordResetConfirmRequestSchema,
          },
        },
      },
    },
    responses: {
      200: createJsonResponse(
        'Password reset completed successfully.',
        PasswordResetConfirmResponseEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      403: context.errorResponses['403'],
      429: context.errorResponses['429'],
      500: context.errorResponses['500'],
    },
  });
}
