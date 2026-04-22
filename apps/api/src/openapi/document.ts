import { OpenApiGeneratorV3 } from '@asteasolutions/zod-to-openapi';

import { registerAuthOpenApi } from '../modules/auth/routes/auth.openapi.js';
import { registerPlatformOpenApi } from '../modules/platform/routes/platform.openapi.js';
import { registerSystemOpenApi } from '../modules/system/routes/system.openapi.js';
import { createOpenApiContext } from './common.js';

type OpenApiDocument = ReturnType<OpenApiGeneratorV3['generateDocument']>;

export function generateOpenApiDocument(): OpenApiDocument {
  const context = createOpenApiContext();

  registerSystemOpenApi(context);
  registerPlatformOpenApi(context);
  registerAuthOpenApi(context);

  return new OpenApiGeneratorV3(context.registry.definitions).generateDocument({
    openapi: '3.0.3',
    info: {
      title: 'Lingo-Abyssinia API',
      version: 'v1',
      description:
        'Code-first OpenAPI document generated from the Lingo-Abyssinia backend contracts and route registrations.',
    },
    servers: [{ url: '/' }],
    tags: [
      {
        name: 'System',
        description: 'Operational endpoints for health and readiness checks.',
      },
      {
        name: 'Platform',
        description: 'Session-aware platform bootstrap endpoints.',
      },
      {
        name: 'Auth',
        description: 'Authentication, session, and password reset endpoints.',
      },
    ],
  });
}
