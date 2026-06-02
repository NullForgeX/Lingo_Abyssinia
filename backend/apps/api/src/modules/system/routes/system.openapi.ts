import { HealthEnvelopeSchema, ReadinessEnvelopeSchema } from '@lingo/contracts';

import { createJsonResponse, type OpenApiContext } from '../../../openapi/common.js';
import { registerRouteDoc } from '../../../openapi/route-doc.js';

export function registerSystemOpenApi(context: OpenApiContext) {
  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/healthz',
    operationId: 'getHealth',
    summary: 'Get liveness status',
    description: 'Returns a lightweight liveness signal for the API process.',
    tags: ['System'],
    responses: {
      200: createJsonResponse('Successful liveness response.', HealthEnvelopeSchema),
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/readyz',
    operationId: 'getReadiness',
    summary: 'Get readiness status',
    description: 'Returns application readiness plus the current database connection state.',
    tags: ['System'],
    responses: {
      200: createJsonResponse('Successful readiness response.', ReadinessEnvelopeSchema),
      500: context.errorResponses['500'],
    },
  });
}
