import { Router, type Router as ExpressRouter } from 'express';

import {
  AttemptStartRequestSchema,
  AttemptSubmitRequestSchema,
  LearnerCurriculumListQuerySchema,
  LearnerLanguageListQuerySchema,
  LearnerAttemptListQuerySchema,
} from '@lingo/contracts';

import { parseObjectIdParam } from '../../../lib/http/object-id.js';
import { sendSuccess } from '../../../lib/http/response.js';
import { requireRole } from '../../../middleware/require-role.middleware.js';
import { validateRequest } from '../../../middleware/validate.middleware.js';
import {
  abandonLearnerAssessmentAttempt,
  getLearnerAssessmentAttemptResult,
  getLearnerAssessmentAttempt,
  getLessonAssessmentRuntime,
  listLearnerAssessmentAttempts,
  submitLearnerAssessmentAttempt,
  startExerciseAssessmentAttempt,
  startLessonAssessmentAttempt,
} from '../../assessment/services/learner-assessment.service.js';
import {
  getLearnerLanguage,
  getLearnerLesson,
  listLearnerLanguages,
  listLearnerLessonExercises,
  listLearnerLessonsByUnit,
  listLearnerUnits,
  searchLearnerLessons,
  selectLearnerLanguage,
} from '../services/learner-curriculum.service.js';

export const learningRouter: ExpressRouter = Router();

function getMetadata(requestId: string) {
  return { requestId };
}

learningRouter.use(requireRole(['learner']));

learningRouter.get(
  '/languages',
  validateRequest(LearnerLanguageListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const languages = await listLearnerLanguages(
        LearnerLanguageListQuerySchema.parse(request.query),
      );

      return sendSuccess(response, languages, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learningRouter.get(
  '/languages/:languageId',
  async (request, response, next) => {
    try {
      const languageId = parseObjectIdParam(request.params, 'languageId');
      const language = await getLearnerLanguage(languageId);

      return sendSuccess(response, language, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learningRouter.post(
  '/languages/:languageId/select',
  async (request, response, next) => {
    try {
      const languageId = parseObjectIdParam(request.params, 'languageId');
      const profile = await selectLearnerLanguage(
        request.auth!.userId,
        languageId,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(response, profile, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learningRouter.get(
  '/languages/:languageId/units',
  validateRequest(LearnerCurriculumListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const languageId = parseObjectIdParam(request.params, 'languageId');
      const units = await listLearnerUnits(
        languageId,
        LearnerCurriculumListQuerySchema.parse(request.query),
      );

      return sendSuccess(response, units, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learningRouter.get(
  '/units/:unitId/lessons',
  validateRequest(LearnerCurriculumListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const unitId = parseObjectIdParam(request.params, 'unitId');
      const lessons = await listLearnerLessonsByUnit(
        unitId,
        LearnerCurriculumListQuerySchema.parse(request.query),
      );

      return sendSuccess(response, lessons, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learningRouter.get('/lessons/:lessonId', async (request, response, next) => {
  try {
    const lessonId = parseObjectIdParam(request.params, 'lessonId');
    const lesson = await getLearnerLesson(lessonId);

    return sendSuccess(response, lesson, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

learningRouter.get(
  '/lessons/:lessonId/runtime',
  async (request, response, next) => {
    try {
      const lessonId = parseObjectIdParam(request.params, 'lessonId');
      const runtime = await getLessonAssessmentRuntime(
        request.auth!.userId,
        lessonId,
      );

      return sendSuccess(response, runtime, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learningRouter.post(
  '/lessons/:lessonId/attempts',
  validateRequest(AttemptStartRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const lessonId = parseObjectIdParam(request.params, 'lessonId');
      const attempt = await startLessonAssessmentAttempt(
        request.auth!.userId,
        lessonId,
        request.body,
      );

      return sendSuccess(response.status(201), attempt, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learningRouter.get(
  '/lessons/:lessonId/attempts',
  validateRequest(LearnerAttemptListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const lessonId = parseObjectIdParam(request.params, 'lessonId');
      const attempts = await listLearnerAssessmentAttempts(
        request.auth!.userId,
        {
          ...LearnerAttemptListQuerySchema.parse(request.query),
          lessonId,
        },
      );

      return sendSuccess(response, attempts, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learningRouter.get(
  '/lessons/:lessonId/exercises',
  validateRequest(LearnerCurriculumListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const lessonId = parseObjectIdParam(request.params, 'lessonId');
      const exercises = await listLearnerLessonExercises(
        lessonId,
        LearnerCurriculumListQuerySchema.parse(request.query),
      );

      return sendSuccess(response, exercises, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learningRouter.post(
  '/exercises/:exerciseId/attempts',
  async (request, response, next) => {
    try {
      const exerciseId = parseObjectIdParam(request.params, 'exerciseId');
      const attempt = await startExerciseAssessmentAttempt(
        request.auth!.userId,
        exerciseId,
      );

      return sendSuccess(response.status(201), attempt, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learningRouter.get(
  '/attempts',
  validateRequest(LearnerAttemptListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const attempts = await listLearnerAssessmentAttempts(
        request.auth!.userId,
        LearnerAttemptListQuerySchema.parse(request.query),
      );

      return sendSuccess(response, attempts, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learningRouter.post(
  '/attempts/:attemptId/submit',
  validateRequest(AttemptSubmitRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const attemptId = parseObjectIdParam(request.params, 'attemptId');
      const result = await submitLearnerAssessmentAttempt(
        request.auth!.userId,
        attemptId,
        request.body,
      );

      return sendSuccess(response, result, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learningRouter.post(
  '/attempts/:attemptId/abandon',
  async (request, response, next) => {
    try {
      const attemptId = parseObjectIdParam(request.params, 'attemptId');
      const attempt = await abandonLearnerAssessmentAttempt(
        request.auth!.userId,
        attemptId,
      );

      return sendSuccess(response, attempt, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learningRouter.get(
  '/attempts/:attemptId/result',
  async (request, response, next) => {
    try {
      const attemptId = parseObjectIdParam(request.params, 'attemptId');
      const result = await getLearnerAssessmentAttemptResult(
        request.auth!.userId,
        attemptId,
      );

      return sendSuccess(response, result, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

learningRouter.get('/attempts/:attemptId', async (request, response, next) => {
  try {
    const attemptId = parseObjectIdParam(request.params, 'attemptId');
    const attempt = await getLearnerAssessmentAttempt(
      request.auth!.userId,
      attemptId,
    );

    return sendSuccess(response, attempt, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

learningRouter.get(
  '/search',
  validateRequest(LearnerCurriculumListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const lessons = await searchLearnerLessons(
        LearnerCurriculumListQuerySchema.parse(request.query),
      );

      return sendSuccess(response, lessons, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);
