import { Router, type Router as ExpressRouter } from 'express';

import {
  CurriculumReorderRequestSchema,
  ExerciseCreateRequestSchema,
  ExerciseUpdateRequestSchema,
  LanguageCreateRequestSchema,
  LanguageUpdateRequestSchema,
  LessonCreateRequestSchema,
  LessonUpdateRequestSchema,
  StaffCurriculumListQuerySchema,
  UnitCreateRequestSchema,
  UnitUpdateRequestSchema,
} from '@lingo/contracts';

import { parseObjectIdParam } from '../../../lib/http/object-id.js';
import { sendSuccess } from '../../../lib/http/response.js';
import { requireRole } from '../../../middleware/require-role.middleware.js';
import { validateRequest } from '../../../middleware/validate.middleware.js';
import {
  getStaffExerciseAssessmentPerformance,
  getStaffLessonAssessmentPerformance,
} from '../../assessment/services/staff-assessment.service.js';
import {
  archiveStaffLanguage,
  archiveStaffExercise,
  archiveStaffLesson,
  archiveStaffUnit,
  createStaffExercise,
  createStaffLanguage,
  createStaffLesson,
  createStaffUnit,
  getStaffExercise,
  getStaffLanguage,
  getStaffLesson,
  getStaffUnit,
  listStaffExercises,
  listStaffLanguages,
  listStaffLessons,
  listStaffUnits,
  reorderStaffLessonExercises,
  reorderStaffLanguageUnits,
  reorderStaffUnitLessons,
  setStaffExercisePublishState,
  setStaffLanguageStatus,
  setStaffLessonPublishState,
  setStaffUnitPublishState,
  updateStaffExercise,
  updateStaffLanguage,
  updateStaffLesson,
  updateStaffUnit,
} from '../services/staff-curriculum.service.js';

export const contentRouter: ExpressRouter = Router();

function getMetadata(requestId: string) {
  return { requestId };
}

contentRouter.use(requireRole(['content_manager', 'system_admin']));

contentRouter.get(
  '/languages',
  validateRequest(StaffCurriculumListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const languages = await listStaffLanguages(StaffCurriculumListQuerySchema.parse(request.query));

      return sendSuccess(response, languages, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

contentRouter.post(
  '/languages',
  validateRequest(LanguageCreateRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const language = await createStaffLanguage(
        request.auth!.userId,
        request.body,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(response.status(201), language, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

contentRouter.get('/languages/:languageId', async (request, response, next) => {
  try {
    const languageId = parseObjectIdParam(request.params, 'languageId');
    const language = await getStaffLanguage(languageId);

    return sendSuccess(response, language, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.patch(
  '/languages/:languageId',
  validateRequest(LanguageUpdateRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const languageId = parseObjectIdParam(request.params, 'languageId');
      const language = await updateStaffLanguage(
        request.auth!.userId,
        languageId,
        request.body,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(response, language, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

contentRouter.post('/languages/:languageId/publish', async (request, response, next) => {
  try {
    const languageId = parseObjectIdParam(request.params, 'languageId');
    const language = await setStaffLanguageStatus(
      request.auth!.userId,
      languageId,
      'active',
      getMetadata(request.requestContext.requestId),
    );

    return sendSuccess(response, language, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.post('/languages/:languageId/unpublish', async (request, response, next) => {
  try {
    const languageId = parseObjectIdParam(request.params, 'languageId');
    const language = await setStaffLanguageStatus(
      request.auth!.userId,
      languageId,
      'inactive',
      getMetadata(request.requestContext.requestId),
    );

    return sendSuccess(response, language, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.post('/languages/:languageId/archive', async (request, response, next) => {
  try {
    const languageId = parseObjectIdParam(request.params, 'languageId');
    const language = await archiveStaffLanguage(
      request.auth!.userId,
      languageId,
      getMetadata(request.requestContext.requestId),
    );

    return sendSuccess(response, language, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.post(
  '/languages/:languageId/units/reorder',
  validateRequest(CurriculumReorderRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const languageId = parseObjectIdParam(request.params, 'languageId');
      const units = await reorderStaffLanguageUnits(
        request.auth!.userId,
        languageId,
        request.body,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(response, units, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

contentRouter.get(
  '/units',
  validateRequest(StaffCurriculumListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const units = await listStaffUnits(StaffCurriculumListQuerySchema.parse(request.query));

      return sendSuccess(response, units, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

contentRouter.post(
  '/units',
  validateRequest(UnitCreateRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const unit = await createStaffUnit(
        request.auth!.userId,
        request.body,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(response.status(201), unit, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

contentRouter.get('/units/:unitId', async (request, response, next) => {
  try {
    const unitId = parseObjectIdParam(request.params, 'unitId');
    const unit = await getStaffUnit(unitId);

    return sendSuccess(response, unit, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.patch(
  '/units/:unitId',
  validateRequest(UnitUpdateRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const unitId = parseObjectIdParam(request.params, 'unitId');
      const unit = await updateStaffUnit(
        request.auth!.userId,
        unitId,
        request.body,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(response, unit, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

contentRouter.post('/units/:unitId/publish', async (request, response, next) => {
  try {
    const unitId = parseObjectIdParam(request.params, 'unitId');
    const unit = await setStaffUnitPublishState(
      request.auth!.userId,
      unitId,
      'published',
      getMetadata(request.requestContext.requestId),
    );

    return sendSuccess(response, unit, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.post('/units/:unitId/unpublish', async (request, response, next) => {
  try {
    const unitId = parseObjectIdParam(request.params, 'unitId');
    const unit = await setStaffUnitPublishState(
      request.auth!.userId,
      unitId,
      'draft',
      getMetadata(request.requestContext.requestId),
    );

    return sendSuccess(response, unit, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.post('/units/:unitId/archive', async (request, response, next) => {
  try {
    const unitId = parseObjectIdParam(request.params, 'unitId');
    const unit = await archiveStaffUnit(
      request.auth!.userId,
      unitId,
      getMetadata(request.requestContext.requestId),
    );

    return sendSuccess(response, unit, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.post(
  '/units/:unitId/lessons/reorder',
  validateRequest(CurriculumReorderRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const unitId = parseObjectIdParam(request.params, 'unitId');
      const lessons = await reorderStaffUnitLessons(
        request.auth!.userId,
        unitId,
        request.body,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(response, lessons, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

contentRouter.get(
  '/lessons',
  validateRequest(StaffCurriculumListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const lessons = await listStaffLessons(StaffCurriculumListQuerySchema.parse(request.query));

      return sendSuccess(response, lessons, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

contentRouter.post(
  '/lessons',
  validateRequest(LessonCreateRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const lesson = await createStaffLesson(
        request.auth!.userId,
        request.body,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(response.status(201), lesson, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

contentRouter.get('/lessons/:lessonId', async (request, response, next) => {
  try {
    const lessonId = parseObjectIdParam(request.params, 'lessonId');
    const lesson = await getStaffLesson(lessonId);

    return sendSuccess(response, lesson, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.get('/lessons/:lessonId/performance', async (request, response, next) => {
  try {
    const lessonId = parseObjectIdParam(request.params, 'lessonId');
    const performance = await getStaffLessonAssessmentPerformance(lessonId);

    return sendSuccess(response, performance, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.patch(
  '/lessons/:lessonId',
  validateRequest(LessonUpdateRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const lessonId = parseObjectIdParam(request.params, 'lessonId');
      const lesson = await updateStaffLesson(
        request.auth!.userId,
        lessonId,
        request.body,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(response, lesson, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

contentRouter.post('/lessons/:lessonId/publish', async (request, response, next) => {
  try {
    const lessonId = parseObjectIdParam(request.params, 'lessonId');
    const lesson = await setStaffLessonPublishState(
      request.auth!.userId,
      lessonId,
      'published',
      getMetadata(request.requestContext.requestId),
    );

    return sendSuccess(response, lesson, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.post('/lessons/:lessonId/unpublish', async (request, response, next) => {
  try {
    const lessonId = parseObjectIdParam(request.params, 'lessonId');
    const lesson = await setStaffLessonPublishState(
      request.auth!.userId,
      lessonId,
      'draft',
      getMetadata(request.requestContext.requestId),
    );

    return sendSuccess(response, lesson, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.post('/lessons/:lessonId/archive', async (request, response, next) => {
  try {
    const lessonId = parseObjectIdParam(request.params, 'lessonId');
    const lesson = await archiveStaffLesson(
      request.auth!.userId,
      lessonId,
      getMetadata(request.requestContext.requestId),
    );

    return sendSuccess(response, lesson, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.post(
  '/lessons/:lessonId/exercises/reorder',
  validateRequest(CurriculumReorderRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const lessonId = parseObjectIdParam(request.params, 'lessonId');
      const exercises = await reorderStaffLessonExercises(
        request.auth!.userId,
        lessonId,
        request.body,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(response, exercises, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

contentRouter.get(
  '/exercises',
  validateRequest(StaffCurriculumListQuerySchema, 'query'),
  async (request, response, next) => {
    try {
      const exercises = await listStaffExercises(StaffCurriculumListQuerySchema.parse(request.query));

      return sendSuccess(response, exercises, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

contentRouter.post(
  '/exercises',
  validateRequest(ExerciseCreateRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const exercise = await createStaffExercise(
        request.auth!.userId,
        request.body,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(response.status(201), exercise, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

contentRouter.get('/exercises/:exerciseId', async (request, response, next) => {
  try {
    const exerciseId = parseObjectIdParam(request.params, 'exerciseId');
    const exercise = await getStaffExercise(exerciseId);

    return sendSuccess(response, exercise, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.get('/exercises/:exerciseId/performance', async (request, response, next) => {
  try {
    const exerciseId = parseObjectIdParam(request.params, 'exerciseId');
    const performance = await getStaffExerciseAssessmentPerformance(exerciseId);

    return sendSuccess(response, performance, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.patch(
  '/exercises/:exerciseId',
  validateRequest(ExerciseUpdateRequestSchema, 'body'),
  async (request, response, next) => {
    try {
      const exerciseId = parseObjectIdParam(request.params, 'exerciseId');
      const exercise = await updateStaffExercise(
        request.auth!.userId,
        exerciseId,
        request.body,
        getMetadata(request.requestContext.requestId),
      );

      return sendSuccess(response, exercise, {
        requestId: request.requestContext.requestId,
      });
    } catch (error) {
      return next(error);
    }
  },
);

contentRouter.post('/exercises/:exerciseId/publish', async (request, response, next) => {
  try {
    const exerciseId = parseObjectIdParam(request.params, 'exerciseId');
    const exercise = await setStaffExercisePublishState(
      request.auth!.userId,
      exerciseId,
      'published',
      getMetadata(request.requestContext.requestId),
    );

    return sendSuccess(response, exercise, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.post('/exercises/:exerciseId/unpublish', async (request, response, next) => {
  try {
    const exerciseId = parseObjectIdParam(request.params, 'exerciseId');
    const exercise = await setStaffExercisePublishState(
      request.auth!.userId,
      exerciseId,
      'draft',
      getMetadata(request.requestContext.requestId),
    );

    return sendSuccess(response, exercise, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});

contentRouter.post('/exercises/:exerciseId/archive', async (request, response, next) => {
  try {
    const exerciseId = parseObjectIdParam(request.params, 'exerciseId');
    const exercise = await archiveStaffExercise(
      request.auth!.userId,
      exerciseId,
      getMetadata(request.requestContext.requestId),
    );

    return sendSuccess(response, exercise, {
      requestId: request.requestContext.requestId,
    });
  } catch (error) {
    return next(error);
  }
});
