import { OpenApiGeneratorV3 } from '@asteasolutions/zod-to-openapi';

import { registerAdminUsersOpenApi } from '../modules/admin/routes/admin-users.openapi.js';
import { registerAuthOpenApi } from '../modules/auth/routes/auth.openapi.js';
import { registerCommunityOpenApi } from '../modules/community/routes/community.openapi.js';
import { registerContentOpenApi } from '../modules/curriculum/routes/content.openapi.js';
import { registerLearningOpenApi } from '../modules/curriculum/routes/learning.openapi.js';
import { registerNotificationsOpenApi } from '../modules/notifications/routes/notifications.openapi.js';
import { registerPlatformOpenApi } from '../modules/platform/routes/platform.openapi.js';
import { registerProgressOpenApi } from '../modules/progress/routes/progress.openapi.js';
import { registerSystemOpenApi } from '../modules/system/routes/system.openapi.js';
import { createOpenApiContext } from './common.js';

type OpenApiDocument = ReturnType<OpenApiGeneratorV3['generateDocument']>;

export function generateOpenApiDocument(): OpenApiDocument {
  const context = createOpenApiContext();

  registerSystemOpenApi(context);
  registerPlatformOpenApi(context);
  registerAuthOpenApi(context);
  registerAdminUsersOpenApi(context);
  registerCommunityOpenApi(context);
  registerContentOpenApi(context);
  registerLearningOpenApi(context);
  registerNotificationsOpenApi(context);
  registerProgressOpenApi(context);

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
      {
        name: 'Admin',
        description: 'System-admin account and role management endpoints.',
      },
      {
        name: 'Community',
        description: 'Lesson and language discussion endpoints.',
      },
      {
        name: 'Content',
        description: 'Curriculum authoring endpoints for content managers and system admins.',
      },
      {
        name: 'Learning',
        description: 'Learner-facing curriculum discovery and lesson delivery endpoints.',
      },
      {
        name: 'Notifications',
        description: 'Authenticated in-app notification inbox endpoints.',
      },
      {
        name: 'Reports',
        description: 'Staff-facing aggregate reporting endpoints.',
      },
    ],
  });
}
