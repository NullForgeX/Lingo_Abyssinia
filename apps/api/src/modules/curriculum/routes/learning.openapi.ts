import { z } from 'zod';
import {
  AttemptStartRequestSchema,
  AttemptSubmitRequestSchema,
  LessonAssessmentRuntimeEnvelopeSchema,
  LearnerAttemptListEnvelopeSchema,
  LearnerAttemptListQuerySchema,
  LearnerCurriculumListQuerySchema,
  LearnerExerciseListEnvelopeSchema,
  LearnerLanguageEnvelopeSchema,
  LearnerLanguageListEnvelopeSchema,
  LearnerLanguageListQuerySchema,
  LearnerLessonEnvelopeSchema,
  LearnerLessonListEnvelopeSchema,
  LearnerUnitListEnvelopeSchema,
  QuizAttemptEnvelopeSchema,
  QuizAttemptResultEnvelopeSchema,
  UserProfileEnvelopeSchema,
  ObjectIdStringSchema,
} from '@lingo/contracts';

import {
  createJsonContent,
  createJsonResponse,
  type OpenApiContext,
} from '../../../openapi/common.js';
import { registerRouteDoc } from '../../../openapi/route-doc.js';

export function registerLearningOpenApi(context: OpenApiContext) {
  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/learning/languages',
    operationId: 'listLearnerLanguages',
    summary: 'List learner-visible languages',
    description:
      'Lists active languages available for learner selection and browsing.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      query: LearnerLanguageListQuerySchema,
    },
    responses: {
      200: createJsonResponse(
        'Languages returned successfully.',
        LearnerLanguageListEnvelopeSchema,
      ),
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/learning/languages/{languageId}',
    operationId: 'getLearnerLanguage',
    summary: 'Get a learner-visible language',
    description:
      'Returns a learner-safe language detail for an active language.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        languageId: ObjectIdStringSchema,
      }),
    },
    responses: {
      200: createJsonResponse(
        'Language returned successfully.',
        LearnerLanguageEnvelopeSchema,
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
    path: '/api/v1/learning/languages/{languageId}/select',
    operationId: 'selectLearnerLanguage',
    summary: 'Select active learner language',
    description:
      'Persists an active language as the learner account preference.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        languageId: ObjectIdStringSchema,
      }),
    },
    responses: {
      200: createJsonResponse(
        'Language selected successfully.',
        UserProfileEnvelopeSchema,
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
    path: '/api/v1/learning/languages/{languageId}/units',
    operationId: 'listLearnerUnits',
    summary: 'List learner-visible units',
    description: 'Lists published units under an active language.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        languageId: ObjectIdStringSchema,
      }),
      query: LearnerCurriculumListQuerySchema,
    },
    responses: {
      200: createJsonResponse(
        'Units returned successfully.',
        LearnerUnitListEnvelopeSchema,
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
    path: '/api/v1/learning/units/{unitId}/lessons',
    operationId: 'listLearnerLessonsByUnit',
    summary: 'List learner-visible lessons',
    description:
      'Lists published lesson summaries under a published unit and active language.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        unitId: ObjectIdStringSchema,
      }),
      query: LearnerCurriculumListQuerySchema,
    },
    responses: {
      200: createJsonResponse(
        'Lessons returned successfully.',
        LearnerLessonListEnvelopeSchema,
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
    path: '/api/v1/learning/lessons/{lessonId}',
    operationId: 'getLearnerLesson',
    summary: 'Get learner lesson content',
    description:
      'Returns full learner-safe lesson content for a published lesson.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        lessonId: ObjectIdStringSchema,
      }),
    },
    responses: {
      200: createJsonResponse(
        'Lesson returned successfully.',
        LearnerLessonEnvelopeSchema,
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
    path: '/api/v1/learning/lessons/{lessonId}/runtime',
    operationId: 'getLessonAssessmentRuntime',
    summary: 'Get lesson assessment runtime',
    description:
      'Returns learner-safe lesson content, published exercises, and any active in-progress attempt without exposing scoring answer keys.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        lessonId: ObjectIdStringSchema,
      }),
    },
    responses: {
      200: createJsonResponse(
        'Lesson assessment runtime returned successfully.',
        LessonAssessmentRuntimeEnvelopeSchema,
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
    path: '/api/v1/learning/lessons/{lessonId}/attempts',
    operationId: 'startLessonAssessmentAttempt',
    summary: 'Start lesson assessment attempt',
    description:
      'Creates or returns an in-progress learner attempt for the published exercises in a learner-visible lesson.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        lessonId: ObjectIdStringSchema,
      }),
      body: {
        content: createJsonContent(AttemptStartRequestSchema),
      },
    },
    responses: {
      201: createJsonResponse(
        'Attempt started successfully.',
        QuizAttemptEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      409: context.errorResponses['409'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/learning/lessons/{lessonId}/attempts',
    operationId: 'listLearnerLessonAssessmentAttempts',
    summary: 'List lesson assessment attempts',
    description:
      'Lists assessment attempts owned by the authenticated learner for one lesson.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        lessonId: ObjectIdStringSchema,
      }),
      query: LearnerAttemptListQuerySchema,
    },
    responses: {
      200: createJsonResponse(
        'Attempts returned successfully.',
        LearnerAttemptListEnvelopeSchema,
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
    path: '/api/v1/learning/lessons/{lessonId}/exercises',
    operationId: 'listLearnerLessonExercises',
    summary: 'List learner-visible lesson exercises',
    description:
      'Lists published exercise definitions for a published lesson without exposing scoring answer keys.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        lessonId: ObjectIdStringSchema,
      }),
      query: LearnerCurriculumListQuerySchema,
    },
    responses: {
      200: createJsonResponse(
        'Exercises returned successfully.',
        LearnerExerciseListEnvelopeSchema,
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
    path: '/api/v1/learning/exercises/{exerciseId}/attempts',
    operationId: 'startExerciseAssessmentAttempt',
    summary: 'Start exercise assessment attempt',
    description:
      'Creates or returns an in-progress learner attempt for a single published exercise under a learner-visible lesson.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        exerciseId: ObjectIdStringSchema,
      }),
    },
    responses: {
      201: createJsonResponse(
        'Attempt started successfully.',
        QuizAttemptEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      409: context.errorResponses['409'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/learning/attempts',
    operationId: 'listLearnerAssessmentAttempts',
    summary: 'List learner assessment attempts',
    description:
      'Lists assessment attempts owned by the authenticated learner with supported history filters.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      query: LearnerAttemptListQuerySchema,
    },
    responses: {
      200: createJsonResponse(
        'Attempts returned successfully.',
        LearnerAttemptListEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'post',
    path: '/api/v1/learning/attempts/{attemptId}/submit',
    operationId: 'submitLearnerAssessmentAttempt',
    summary: 'Submit learner assessment attempt',
    description:
      'Scores an in-progress learner-owned attempt, persists normalized answers, and returns immediate feedback.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        attemptId: ObjectIdStringSchema,
      }),
      body: {
        content: createJsonContent(AttemptSubmitRequestSchema),
      },
    },
    responses: {
      200: createJsonResponse(
        'Attempt scored successfully.',
        QuizAttemptResultEnvelopeSchema,
      ),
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
    path: '/api/v1/learning/attempts/{attemptId}/abandon',
    operationId: 'abandonLearnerAssessmentAttempt',
    summary: 'Abandon learner assessment attempt',
    description:
      'Marks an in-progress learner-owned attempt as abandoned so a later retry can create a new attempt number.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        attemptId: ObjectIdStringSchema,
      }),
    },
    responses: {
      200: createJsonResponse(
        'Attempt abandoned successfully.',
        QuizAttemptEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      409: context.errorResponses['409'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/learning/attempts/{attemptId}/result',
    operationId: 'getLearnerAssessmentAttemptResult',
    summary: 'Get learner assessment result',
    description:
      'Returns the scored result and feedback for one attempt owned by the authenticated learner.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        attemptId: ObjectIdStringSchema,
      }),
    },
    responses: {
      200: createJsonResponse(
        'Attempt result returned successfully.',
        QuizAttemptResultEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      409: context.errorResponses['409'],
      500: context.errorResponses['500'],
    },
  });

  registerRouteDoc(context.registry, {
    method: 'get',
    path: '/api/v1/learning/attempts/{attemptId}',
    operationId: 'getLearnerAssessmentAttempt',
    summary: 'Get learner assessment attempt',
    description: 'Returns a single attempt owned by the authenticated learner.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      params: z.object({
        attemptId: ObjectIdStringSchema,
      }),
    },
    responses: {
      200: createJsonResponse(
        'Attempt returned successfully.',
        QuizAttemptEnvelopeSchema,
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
    path: '/api/v1/learning/search',
    operationId: 'searchLearnerLessons',
    summary: 'Search learner-visible lessons',
    description:
      'Searches published lesson summaries across learner-visible curriculum.',
    tags: ['Learning'],
    security: context.security.accessTokenCookie,
    request: {
      query: LearnerCurriculumListQuerySchema,
    },
    responses: {
      200: createJsonResponse(
        'Search results returned successfully.',
        LearnerLessonListEnvelopeSchema,
      ),
      400: context.errorResponses['400'],
      401: context.errorResponses['401'],
      403: context.errorResponses['403'],
      404: context.errorResponses['404'],
      500: context.errorResponses['500'],
    },
  });
}
