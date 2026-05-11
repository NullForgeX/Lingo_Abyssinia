import {
  CurriculumReorderRequestSchema,
  ExerciseCreateRequestSchema,
  ExerciseUpdateRequestSchema,
  LanguageCreateRequestSchema,
  LanguageUpdateRequestSchema,
  LessonCreateRequestSchema,
  LessonUpdateRequestSchema,
  ObjectIdStringSchema,
  AssessmentPerformanceSummaryEnvelopeSchema,
  StaffExerciseEnvelopeSchema,
  StaffExerciseListEnvelopeSchema,
  StaffExerciseReorderEnvelopeSchema,
  StaffLanguageEnvelopeSchema,
  StaffLanguageListEnvelopeSchema,
  StaffLessonEnvelopeSchema,
  StaffLessonListEnvelopeSchema,
  StaffLessonReorderEnvelopeSchema,
  StaffUnitEnvelopeSchema,
  StaffUnitListEnvelopeSchema,
  StaffUnitReorderEnvelopeSchema,
  UnitCreateRequestSchema,
  UnitUpdateRequestSchema,
} from '@lingo/contracts';
import { z } from 'zod';

import {
  createJsonResponse,
  type OpenApiContext,
} from '../../../openapi/common.js';
import { registerRouteDoc } from '../../../openapi/route-doc.js';

const languageParamsSchema = z.object({ languageId: ObjectIdStringSchema });
const unitParamsSchema = z.object({ unitId: ObjectIdStringSchema });
const lessonParamsSchema = z.object({ lessonId: ObjectIdStringSchema });
const exerciseParamsSchema = z.object({ exerciseId: ObjectIdStringSchema });

function formatLifecycleAction(action: 'publish' | 'unpublish' | 'archive') {
  return `${action.charAt(0).toUpperCase()}${action.slice(1)}`;
}

export function registerContentOpenApi(context: OpenApiContext) {
  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/content/languages',
    operationId: 'listStaffLanguages',
    summary: 'List managed languages',
    description:
      'Lists language catalog records for content managers and system admins, including draft/inactive and optionally archived records.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    responses: {
      200: createJsonResponse(
        'Languages returned successfully.',
        StaffLanguageListEnvelopeSchema,
      ),
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/content/languages',
    operationId: 'createStaffLanguage',
    summary: 'Create a managed language',
    description:
      'Creates an Ethiopian language category for curriculum authoring. Restricted to content managers and system admins.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      body: {
        required: true,
        content: {
          'application/json': {
            schema: LanguageCreateRequestSchema,
          },
        },
      },
    },
    responses: {
      201: createJsonResponse(
        'Language created successfully.',
        StaffLanguageEnvelopeSchema,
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
    path: '/api/v1/content/languages/{languageId}',
    operationId: 'getStaffLanguage',
    summary: 'Get a managed language',
    description: 'Returns a staff-facing language record.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      params: languageParamsSchema,
    },
    responses: {
      200: createJsonResponse(
        'Language returned successfully.',
        StaffLanguageEnvelopeSchema,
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
    path: '/api/v1/content/languages/{languageId}',
    operationId: 'updateStaffLanguage',
    summary: 'Update a managed language',
    description: 'Updates staff-managed language metadata.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      params: languageParamsSchema,
      body: {
        required: true,
        content: {
          'application/json': {
            schema: LanguageUpdateRequestSchema,
          },
        },
      },
    },
    responses: {
      200: createJsonResponse(
        'Language updated successfully.',
        StaffLanguageEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      409: context.errorResponses['409'],
      500: context.errorResponses['500'],
    },
  });

  for (const action of ['publish', 'unpublish', 'archive'] as const) {
    registerRouteDoc(context.registry, {
      method: 'post',
      path: `/api/v1/content/languages/{languageId}/${action}`,
      operationId: `${action}StaffLanguage`,
      summary: `${formatLifecycleAction(action)} a managed language`,
      description: `Applies the ${action} lifecycle transition to a managed language.`,
      tags: ['Content'],
      security: context.security.accessTokenCookie,
      request: {
        params: languageParamsSchema,
      },
      responses: {
        200: createJsonResponse(
          'Language lifecycle transition applied.',
          StaffLanguageEnvelopeSchema,
        ),
        400: context.errorResponses['400'],
        401: context.errorResponses['401'],
        403: context.errorResponses['403'],
        404: context.errorResponses['404'],
        500: context.errorResponses['500'],
      },
    });
  }

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/content/languages/{languageId}/units/reorder',
    operationId: 'reorderStaffLanguageUnits',
    summary: 'Reorder units in a language',
    description: 'Applies duplicate-free unit ordering within a language.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      params: languageParamsSchema,
      body: {
        required: true,
        content: {
          'application/json': {
            schema: CurriculumReorderRequestSchema,
          },
        },
      },
    },
    responses: {
      200: createJsonResponse(
        'Units reordered successfully.',
        StaffUnitReorderEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/content/units',
    operationId: 'listStaffUnits',
    summary: 'List managed units',
    description:
      'Lists staff-managed units with language, publish-state, search, pagination, and sort filters.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    responses: {
      200: createJsonResponse(
        'Units returned successfully.',
        StaffUnitListEnvelopeSchema,
      ),
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/content/units',
    operationId: 'createStaffUnit',
    summary: 'Create a managed unit',
    description: 'Creates an ordered unit under a managed language.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      body: {
        required: true,
        content: {
          'application/json': {
            schema: UnitCreateRequestSchema,
          },
        },
      },
    },
    responses: {
      201: createJsonResponse(
        'Unit created successfully.',
        StaffUnitEnvelopeSchema,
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
    path: '/api/v1/content/units/{unitId}',
    operationId: 'getStaffUnit',
    summary: 'Get a managed unit',
    description: 'Returns a staff-facing unit record.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      params: unitParamsSchema,
    },
    responses: {
      200: createJsonResponse(
        'Unit returned successfully.',
        StaffUnitEnvelopeSchema,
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
    path: '/api/v1/content/units/{unitId}',
    operationId: 'updateStaffUnit',
    summary: 'Update a managed unit',
    description: 'Updates staff-managed unit metadata.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      params: unitParamsSchema,
      body: {
        required: true,
        content: {
          'application/json': {
            schema: UnitUpdateRequestSchema,
          },
        },
      },
    },
    responses: {
      200: createJsonResponse(
        'Unit updated successfully.',
        StaffUnitEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      409: context.errorResponses['409'],
      500: context.errorResponses['500'],
    },
  });

  for (const action of ['publish', 'unpublish', 'archive'] as const) {
    registerRouteDoc(context.registry, {
      method: 'post',
      path: `/api/v1/content/units/{unitId}/${action}`,
      operationId: `${action}StaffUnit`,
      summary: `${formatLifecycleAction(action)} a managed unit`,
      description: `Applies the ${action} lifecycle transition to a managed unit.`,
      tags: ['Content'],
      security: context.security.accessTokenCookie,
      request: {
        params: unitParamsSchema,
      },
      responses: {
        200: createJsonResponse(
          'Unit lifecycle transition applied.',
          StaffUnitEnvelopeSchema,
        ),
        400: context.errorResponses['400'],
        401: context.errorResponses['401'],
        403: context.errorResponses['403'],
        404: context.errorResponses['404'],
        500: context.errorResponses['500'],
      },
    });
  }

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/content/units/{unitId}/lessons/reorder',
    operationId: 'reorderStaffUnitLessons',
    summary: 'Reorder lessons in a unit',
    description: 'Applies duplicate-free lesson ordering within a unit.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      params: unitParamsSchema,
      body: {
        required: true,
        content: {
          'application/json': {
            schema: CurriculumReorderRequestSchema,
          },
        },
      },
    },
    responses: {
      200: createJsonResponse(
        'Lessons reordered successfully.',
        StaffLessonReorderEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/content/lessons',
    operationId: 'listStaffLessons',
    summary: 'List managed lessons',
    description:
      'Lists staff-managed lessons with hierarchy, publish-state, search, pagination, and sort filters. Full lesson bodies are omitted from list results.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    responses: {
      200: createJsonResponse(
        'Lessons returned successfully.',
        StaffLessonListEnvelopeSchema,
      ),
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/content/lessons',
    operationId: 'createStaffLesson',
    summary: 'Create a managed lesson',
    description:
      'Creates an ordered lesson under a managed unit with structured text/media blocks.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      body: {
        required: true,
        content: {
          'application/json': {
            schema: LessonCreateRequestSchema,
          },
        },
      },
    },
    responses: {
      201: createJsonResponse(
        'Lesson created successfully.',
        StaffLessonEnvelopeSchema,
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
    path: '/api/v1/content/lessons/{lessonId}',
    operationId: 'getStaffLesson',
    summary: 'Get a managed lesson',
    description:
      'Returns a staff-facing lesson record with structured content blocks.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      params: lessonParamsSchema,
    },
    responses: {
      200: createJsonResponse(
        'Lesson returned successfully.',
        StaffLessonEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/content/lessons/{lessonId}/performance',
    operationId: 'getStaffLessonAssessmentPerformance',
    summary: 'Get lesson assessment performance',
    description:
      'Returns aggregate-only lesson assessment performance for staff, including per-exercise correctness rates without raw learner answers.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      params: lessonParamsSchema,
    },
    responses: {
      200: createJsonResponse(
        'Lesson assessment performance returned successfully.',
        AssessmentPerformanceSummaryEnvelopeSchema,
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
    path: '/api/v1/content/lessons/{lessonId}',
    operationId: 'updateStaffLesson',
    summary: 'Update a managed lesson',
    description: 'Updates staff-managed lesson metadata and content blocks.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      params: lessonParamsSchema,
      body: {
        required: true,
        content: {
          'application/json': {
            schema: LessonUpdateRequestSchema,
          },
        },
      },
    },
    responses: {
      200: createJsonResponse(
        'Lesson updated successfully.',
        StaffLessonEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      409: context.errorResponses['409'],
      500: context.errorResponses['500'],
    },
  });

  for (const action of ['publish', 'unpublish', 'archive'] as const) {
    registerRouteDoc(context.registry, {
      method: 'post',
      path: `/api/v1/content/lessons/{lessonId}/${action}`,
      operationId: `${action}StaffLesson`,
      summary: `${formatLifecycleAction(action)} a managed lesson`,
      description: `Applies the ${action} lifecycle transition to a managed lesson.`,
      tags: ['Content'],
      security: context.security.accessTokenCookie,
      request: {
        params: lessonParamsSchema,
      },
      responses: {
        200: createJsonResponse(
          'Lesson lifecycle transition applied.',
          StaffLessonEnvelopeSchema,
        ),
        400: context.errorResponses['400'],
        401: context.errorResponses['401'],
        403: context.errorResponses['403'],
        404: context.errorResponses['404'],
        500: context.errorResponses['500'],
      },
    });
  }

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/content/lessons/{lessonId}/exercises/reorder',
    operationId: 'reorderStaffLessonExercises',
    summary: 'Reorder exercises in a lesson',
    description: 'Applies duplicate-free exercise ordering within a lesson.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      params: lessonParamsSchema,
      body: {
        required: true,
        content: {
          'application/json': {
            schema: CurriculumReorderRequestSchema,
          },
        },
      },
    },
    responses: {
      200: createJsonResponse(
        'Exercises reordered successfully.',
        StaffExerciseReorderEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/content/exercises',
    operationId: 'listStaffExercises',
    summary: 'List managed exercises',
    description:
      'Lists staff-managed exercise definitions with hierarchy, publish-state, search, pagination, and sort filters.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    responses: {
      200: createJsonResponse(
        'Exercises returned successfully.',
        StaffExerciseListEnvelopeSchema,
      ),
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/content/exercises',
    operationId: 'createStaffExercise',
    summary: 'Create a managed exercise',
    description:
      'Creates a lesson-linked exercise definition for later assessment delivery and scoring.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      body: {
        required: true,
        content: {
          'application/json': {
            schema: ExerciseCreateRequestSchema,
          },
        },
      },
    },
    responses: {
      201: createJsonResponse(
        'Exercise created successfully.',
        StaffExerciseEnvelopeSchema,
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
    path: '/api/v1/content/exercises/{exerciseId}',
    operationId: 'getStaffExercise',
    summary: 'Get a managed exercise',
    description:
      'Returns a staff-facing exercise definition, including authoring metadata.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      params: exerciseParamsSchema,
    },
    responses: {
      200: createJsonResponse(
        'Exercise returned successfully.',
        StaffExerciseEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/content/exercises/{exerciseId}/performance',
    operationId: 'getStaffExerciseAssessmentPerformance',
    summary: 'Get exercise assessment performance',
    description:
      'Returns aggregate-only exercise assessment performance for staff without raw learner answers.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      params: exerciseParamsSchema,
    },
    responses: {
      200: createJsonResponse(
        'Exercise assessment performance returned successfully.',
        AssessmentPerformanceSummaryEnvelopeSchema,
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
    path: '/api/v1/content/exercises/{exerciseId}',
    operationId: 'updateStaffExercise',
    summary: 'Update a managed exercise',
    description:
      'Updates a staff-managed exercise definition without accepting learner attempts.',
    tags: ['Content'],
    security: context.security.accessTokenCookie,
    request: {
      params: exerciseParamsSchema,
      body: {
        required: true,
        content: {
          'application/json': {
            schema: ExerciseUpdateRequestSchema,
          },
        },
      },
    },
    responses: {
      200: createJsonResponse(
        'Exercise updated successfully.',
        StaffExerciseEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });

  for (const action of ['publish', 'unpublish', 'archive'] as const) {
    registerRouteDoc(context.registry, {
      method: 'post',
      path: `/api/v1/content/exercises/{exerciseId}/${action}`,
      operationId: `${action}StaffExercise`,
      summary: `${formatLifecycleAction(action)} a managed exercise`,
      description: `Applies the ${action} lifecycle transition to a managed exercise definition.`,
      tags: ['Content'],
      security: context.security.accessTokenCookie,
      request: {
        params: exerciseParamsSchema,
      },
      responses: {
        200: createJsonResponse(
          'Exercise lifecycle transition applied.',
          StaffExerciseEnvelopeSchema,
        ),
        400: context.errorResponses['400'],
        401: context.errorResponses['401'],
        403: context.errorResponses['403'],
        404: context.errorResponses['404'],
        500: context.errorResponses['500'],
      },
    });
  }
}
