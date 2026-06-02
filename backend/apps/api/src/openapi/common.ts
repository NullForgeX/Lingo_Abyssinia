import { OpenAPIRegistry, type ZodMediaTypeObject } from '@asteasolutions/zod-to-openapi';
import { ApiFailureEnvelopeSchema } from '@lingo/contracts';
import type { ZodTypeAny } from 'zod';

import {
  ACCESS_TOKEN_COOKIE_NAME,
  REFRESH_TOKEN_COOKIE_NAME,
} from '../lib/auth/cookies.js';

type ErrorStatusCode = '400' | '401' | '403' | '404' | '409' | '429' | '500';

type SecurityRequirement = Record<string, string[]>;

export type OpenApiContext = {
  registry: OpenAPIRegistry;
  errorResponses: Record<ErrorStatusCode, { $ref: string }>;
  security: {
    accessTokenCookie: SecurityRequirement[];
    refreshTokenCookie: SecurityRequirement[];
  };
};

function createFailureExample(code: string, message: string) {
  return {
    success: false,
    error: {
      code,
      message,
      requestId: '6d5d0cf4-95c8-49cc-bf66-f01f5efa93e8',
    },
  };
}

function createFailureResponse(
  description: string,
  schemaRef: { $ref: string },
  code: string,
  message: string,
) {
  return {
    description,
    content: {
      'application/json': {
        schema: schemaRef,
        example: createFailureExample(code, message),
      },
    },
  };
}

export function createJsonContent(
  schema: ZodTypeAny,
  example?: ZodMediaTypeObject['example'],
) {
  return {
    'application/json': {
      schema,
      ...(example ? { example } : {}),
    },
  };
}

export function createJsonResponse(
  description: string,
  schema: ZodTypeAny,
  example?: ZodMediaTypeObject['example'],
) {
  return {
    description,
    content: createJsonContent(schema, example),
  };
}

export function createOpenApiContext(): OpenApiContext {
  const registry = new OpenAPIRegistry();
  registry.register('ApiFailureEnvelope', ApiFailureEnvelopeSchema);

  const accessTokenSecurityScheme = registry.registerComponent('securitySchemes', 'AccessTokenCookie', {
    type: 'apiKey',
    in: 'cookie',
    name: ACCESS_TOKEN_COOKIE_NAME,
    description: 'HTTP-only cookie carrying the short-lived access token.',
  });
  const refreshTokenSecurityScheme = registry.registerComponent(
    'securitySchemes',
    'RefreshTokenCookie',
    {
      type: 'apiKey',
      in: 'cookie',
      name: REFRESH_TOKEN_COOKIE_NAME,
      description: 'HTTP-only cookie carrying the refresh token used for session rotation.',
    },
  );

  return {
    registry,
    errorResponses: {
      400: registry.registerComponent(
        'responses',
        'BadRequestError',
        createFailureResponse(
          'Request validation failed.',
          { $ref: '#/components/schemas/ApiFailureEnvelope' },
          'validation_error',
          'Request validation failed.',
        ),
      ).ref,
      401: registry.registerComponent(
        'responses',
        'UnauthorizedError',
        createFailureResponse(
          'Authentication is required or the provided credentials are invalid.',
          { $ref: '#/components/schemas/ApiFailureEnvelope' },
          'unauthorized',
          'Authentication is required.',
        ),
      ).ref,
      403: registry.registerComponent(
        'responses',
        'ForbiddenError',
        createFailureResponse(
          'The authenticated user is not allowed to perform this action.',
          { $ref: '#/components/schemas/ApiFailureEnvelope' },
          'forbidden',
          'This account is suspended.',
        ),
      ).ref,
      404: registry.registerComponent(
        'responses',
        'NotFoundError',
        createFailureResponse(
          'The requested route does not exist.',
          { $ref: '#/components/schemas/ApiFailureEnvelope' },
          'not_found',
          'Route not found: GET /missing',
        ),
      ).ref,
      409: registry.registerComponent(
        'responses',
        'ConflictError',
        createFailureResponse(
          'The requested operation conflicts with the current resource state.',
          { $ref: '#/components/schemas/ApiFailureEnvelope' },
          'conflict',
          'An account with this email already exists.',
        ),
      ).ref,
      429: registry.registerComponent(
        'responses',
        'RateLimitedError',
        createFailureResponse(
          'Too many requests were received for this route.',
          { $ref: '#/components/schemas/ApiFailureEnvelope' },
          'rate_limited',
          'Too many requests. Please try again later.',
        ),
      ).ref,
      500: registry.registerComponent(
        'responses',
        'InternalServerError',
        createFailureResponse(
          'An unexpected internal error occurred.',
          { $ref: '#/components/schemas/ApiFailureEnvelope' },
          'internal_error',
          'An unexpected error occurred.',
        ),
      ).ref,
    },
    security: {
      accessTokenCookie: [{ [accessTokenSecurityScheme.name]: [] }],
      refreshTokenCookie: [{ [refreshTokenSecurityScheme.name]: [] }],
    },
  };
}
