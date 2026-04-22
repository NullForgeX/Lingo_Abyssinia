import { AuthBootstrapEnvelopeSchema } from '@lingo/contracts';

import { createJsonResponse, type OpenApiContext } from '../../../openapi/common.js';
import { registerRouteDoc } from '../../../openapi/route-doc.js';

export function registerPlatformOpenApi(context: OpenApiContext) {
  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/platform/bootstrap',
    operationId: 'getPlatformBootstrap',
    summary: 'Get client bootstrap payload',
    description:
      'Returns the minimal session-aware bootstrap payload for clients. The route works for both anonymous and authenticated requests.',
    tags: ['Platform'],
    responses: {
      200: createJsonResponse('Bootstrap payload returned successfully.', AuthBootstrapEnvelopeSchema),
      500: context.errorResponses['500'],
    },
  });
}
