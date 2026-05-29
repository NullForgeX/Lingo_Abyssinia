import type {
  AttemptStartRequest,
  AttemptSubmitRequest,
  ExerciseFeedback,
  LearnerAnswerSubmission,
  LearnerAttemptListQuery,
  ScoreSummary,
  SubmittedAnswer,
} from '@lingo/contracts';
import {
  ExerciseModel,
  LanguageModel,
  LessonModel,
  QuizAttemptModel,
  UnitModel,
} from '@lingo/database';

import { AppError } from '../../../lib/http/app-error.js';
import {
  getLearnerLanguageVisibilityFilter,
  getLearnerPublishableVisibilityFilter,
  toLearnerExerciseDto,
  toLearnerLessonDetailDto,
} from '../../curriculum/services/curriculum.dto.js';
import {
  toQuizAttemptDto,
  toQuizAttemptResultDto,
  type QuizAttemptSource,
} from './assessment.dto.js';
import {
  AssessmentScoringError,
  scoreExercise,
  type ExerciseScoreResult,
  type ScorableExercise,
} from './scoring.service.js';
import { processScoredAttemptProgress } from '../../progress/services/progress.service.js';

function createNotFoundError(resourceName: string) {
  return new AppError(`${resourceName} was not found.`, {
    code: 'not_found',
    statusCode: 404,
  });
}

function createValidationError(message: string) {
  return new AppError(message, {
    code: 'validation_error',
    statusCode: 400,
  });
}

function createConflictError(message: string) {
  return new AppError(message, {
    code: 'conflict',
    statusCode: 409,
  });
}

function isDuplicateKeyError(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  );
}

function getPagination(query: LearnerAttemptListQuery) {
  return {
    limit: query.pageSize,
    skip: (query.page - 1) * query.pageSize,
  };
}

function createPaginatedResult<TItem>(
  items: TItem[],
  totalItems: number,
  query: LearnerAttemptListQuery,
) {
  return {
    items,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
  };
}

async function getVisibleLanguage(languageId: string) {
  const language = await LanguageModel.findOne({
    _id: languageId,
    ...getLearnerLanguageVisibilityFilter(),
  }).lean();

  if (!language) {
    throw createNotFoundError('Language');
  }

  return language;
}

async function getVisibleUnit(unitId: string) {
  const unit = await UnitModel.findOne({
    _id: unitId,
    ...getLearnerPublishableVisibilityFilter(),
  }).lean();

  if (!unit) {
    throw createNotFoundError('Unit');
  }

  await getVisibleLanguage(String(unit.languageId));

  return unit;
}

async function getVisibleLesson(lessonId: string) {
  const lesson = await LessonModel.findOne({
    _id: lessonId,
    ...getLearnerPublishableVisibilityFilter(),
  }).lean();

  if (!lesson) {
    throw createNotFoundError('Lesson');
  }

  const unit = await getVisibleUnit(String(lesson.unitId));

  if (String(unit.languageId) !== String(lesson.languageId)) {
    throw createNotFoundError('Lesson');
  }

  return { lesson, unit };
}

async function getVisibleLessonExercises(lessonId: string) {
  return ExerciseModel.find({
    lessonId,
    ...getLearnerPublishableVisibilityFilter(),
  })
    .sort({ order: 1, _id: 1 })
    .lean();
}

async function getAttemptExercises(exerciseIds: string[]) {
  const exercises = await ExerciseModel.find({
    _id: { $in: exerciseIds },
    deletedAt: null,
  }).lean();
  const exerciseById = new Map(
    exercises.map((exercise) => [String(exercise._id), exercise]),
  );
  const missingExerciseId = exerciseIds.find(
    (exerciseId) => !exerciseById.has(exerciseId),
  );

  if (missingExerciseId) {
    throw createValidationError(
      'Attempt references an exercise that is no longer available.',
    );
  }

  return exerciseIds.map((exerciseId) => exerciseById.get(exerciseId)!);
}

async function findActiveAttempt(learnerId: string, lessonId: string) {
  const attempt = await QuizAttemptModel.findOne({
    learnerId,
    lessonId,
    status: 'in_progress',
    deletedAt: null,
  })
    .sort({ updatedAt: -1, _id: -1 })
    .lean();

  return attempt ? toQuizAttemptDto(attempt as QuizAttemptSource) : null;
}

function selectAttemptExerciseIds(
  publishedExerciseIds: string[],
  request: AttemptStartRequest,
) {
  const requestedExerciseIds = request.exerciseIds ?? publishedExerciseIds;

  if (requestedExerciseIds.length === 0) {
    throw createValidationError(
      'Cannot start an attempt for a lesson with no published exercises.',
    );
  }

  const publishedIdSet = new Set(publishedExerciseIds);
  const invalidExerciseIds = requestedExerciseIds.filter(
    (exerciseId) => !publishedIdSet.has(exerciseId),
  );

  if (invalidExerciseIds.length > 0) {
    throw createValidationError(
      'Attempt exerciseIds must belong to published exercises in this lesson.',
    );
  }

  return requestedExerciseIds;
}

async function createAttempt(input: {
  learnerId: string;
  languageId: string;
  unitId: string;
  lessonId: string;
  exerciseIds: string[];
}) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const latestAttempt = await QuizAttemptModel.findOne({
      learnerId: input.learnerId,
      lessonId: input.lessonId,
      deletedAt: null,
    })
      .select({ attemptNumber: 1 })
      .sort({ attemptNumber: -1 })
      .lean();

    try {
      const createdAttempt = await QuizAttemptModel.create({
        learnerId: input.learnerId,
        languageId: input.languageId,
        unitId: input.unitId,
        lessonId: input.lessonId,
        exerciseIds: input.exerciseIds,
        attemptNumber: (latestAttempt?.attemptNumber ?? 0) + 1,
      });

      return toQuizAttemptDto(createdAttempt.toObject() as QuizAttemptSource);
    } catch (error) {
      if (!isDuplicateKeyError(error)) {
        throw error;
      }

      const activeAttempt = await findActiveAttempt(
        input.learnerId,
        input.lessonId,
      );

      if (activeAttempt) {
        return activeAttempt;
      }
    }
  }

  throw createConflictError(
    'Could not start an assessment attempt. Please retry.',
  );
}

function toScorableExercise(
  exercise: Awaited<ReturnType<typeof getAttemptExercises>>[number],
): ScorableExercise {
  return {
    id: String(exercise._id),
    type: exercise.type,
    options: exercise.options ?? [],
    scoring: exercise.scoring
      ? {
          maxScore: exercise.scoring.maxScore,
          correctOptionIds: exercise.scoring.correctOptionIds,
          acceptedAnswers: exercise.scoring.acceptedAnswers,
        }
      : null,
    explanation: exercise.explanation ?? null,
  };
}

function validateSubmittedExerciseSet(
  attemptExerciseIds: string[],
  answers: LearnerAnswerSubmission[],
) {
  const attemptExerciseIdSet = new Set(attemptExerciseIds);
  const submittedExerciseIds = answers.map((answer) => answer.exerciseId);
  const submittedExerciseIdSet = new Set(submittedExerciseIds);

  if (submittedExerciseIds.length !== submittedExerciseIdSet.size) {
    throw createValidationError(
      'Each exercise can be answered only once per submission.',
    );
  }

  const unknownExerciseId = submittedExerciseIds.find(
    (exerciseId) => !attemptExerciseIdSet.has(exerciseId),
  );

  if (unknownExerciseId) {
    throw createValidationError(
      'Submission includes an exercise that is not part of this attempt.',
    );
  }

  const missingExerciseId = attemptExerciseIds.find(
    (exerciseId) => !submittedExerciseIdSet.has(exerciseId),
  );

  if (missingExerciseId) {
    throw createValidationError(
      'Submission must include an answer for every exercise in the attempt.',
    );
  }
}

function createAttemptScoreSummary(
  results: ExerciseScoreResult[],
): ScoreSummary {
  const score = results.reduce(
    (total, result) => total + result.scoreSummary.score,
    0,
  );
  const maxScore = results.reduce(
    (total, result) => total + result.scoreSummary.maxScore,
    0,
  );
  const correctCount = results.reduce(
    (total, result) => total + (result.scoreSummary.correctCount ?? 0),
    0,
  );
  const totalCount = results.reduce(
    (total, result) => total + (result.scoreSummary.totalCount ?? 0),
    0,
  );
  const percentage =
    maxScore === 0 ? 0 : Number(((score / maxScore) * 100).toFixed(2));

  return {
    score,
    maxScore,
    percentage,
    passed: score === maxScore,
    correctCount,
    totalCount,
  };
}

function appendSubmittedAt(
  answer: LearnerAnswerSubmission,
  submittedAt: Date,
): SubmittedAnswer {
  return {
    ...answer,
    submittedAt: submittedAt.toISOString(),
  } as SubmittedAnswer;
}

function createStoredFeedback(
  feedback: ExerciseFeedback,
  submittedAt: Date,
): ExerciseFeedback {
  return {
    ...feedback,
    submittedAnswer: appendSubmittedAt(feedback.submittedAnswer, submittedAt),
  };
}

function convertScoringError(error: unknown): never {
  if (error instanceof AssessmentScoringError) {
    throw createValidationError(error.message);
  }

  throw error;
}

export async function getLessonAssessmentRuntime(
  learnerId: string,
  lessonId: string,
) {
  const { lesson } = await getVisibleLesson(lessonId);
  const exercises = await getVisibleLessonExercises(lessonId);
  const activeAttempt = await findActiveAttempt(learnerId, lessonId);

  return {
    lesson: toLearnerLessonDetailDto(lesson),
    exercises: exercises.map(toLearnerExerciseDto),
    activeAttempt,
  };
}

export async function startLessonAssessmentAttempt(
  learnerId: string,
  lessonId: string,
  request: AttemptStartRequest,
) {
  const { lesson, unit } = await getVisibleLesson(lessonId);
  const exercises = await getVisibleLessonExercises(lessonId);
  const exerciseIds = selectAttemptExerciseIds(
    exercises.map((exercise) => String(exercise._id)),
    request,
  );
  const activeAttempt = await findActiveAttempt(learnerId, lessonId);

  if (activeAttempt) {
    return activeAttempt;
  }

  return createAttempt({
    learnerId,
    languageId: String(lesson.languageId),
    unitId: String(unit._id),
    lessonId,
    exerciseIds,
  });
}

export async function startExerciseAssessmentAttempt(
  learnerId: string,
  exerciseId: string,
) {
  const exercise = await ExerciseModel.findOne({
    _id: exerciseId,
    ...getLearnerPublishableVisibilityFilter(),
  }).lean();

  if (!exercise) {
    throw createNotFoundError('Exercise');
  }

  const { lesson, unit } = await getVisibleLesson(String(exercise.lessonId));
  const activeAttempt = await findActiveAttempt(learnerId, String(lesson._id));

  if (activeAttempt) {
    return activeAttempt;
  }

  return createAttempt({
    learnerId,
    languageId: String(lesson.languageId),
    unitId: String(unit._id),
    lessonId: String(lesson._id),
    exerciseIds: [exerciseId],
  });
}

export async function getLearnerAssessmentAttempt(
  learnerId: string,
  attemptId: string,
) {
  const attempt = await QuizAttemptModel.findOne({
    _id: attemptId,
    learnerId,
    deletedAt: null,
  }).lean();

  if (!attempt) {
    throw createNotFoundError('Attempt');
  }

  return toQuizAttemptDto(attempt as QuizAttemptSource);
}

export async function abandonLearnerAssessmentAttempt(
  learnerId: string,
  attemptId: string,
) {
  const attempt = await QuizAttemptModel.findOneAndUpdate(
    {
      _id: attemptId,
      learnerId,
      status: 'in_progress',
      deletedAt: null,
    },
    {
      $set: {
        status: 'abandoned',
      },
    },
    {
      returnDocument: 'after',
      runValidators: true,
    },
  ).lean();

  if (!attempt) {
    const existingAttempt = await QuizAttemptModel.findOne({
      _id: attemptId,
      learnerId,
      deletedAt: null,
    }).lean();

    if (!existingAttempt) {
      throw createNotFoundError('Attempt');
    }

    throw createConflictError('Only in-progress attempts can be abandoned.');
  }

  return toQuizAttemptDto(attempt as QuizAttemptSource);
}

export async function submitLearnerAssessmentAttempt(
  learnerId: string,
  attemptId: string,
  request: AttemptSubmitRequest,
) {
  const attempt = await QuizAttemptModel.findOne({
    _id: attemptId,
    learnerId,
    deletedAt: null,
  }).lean();

  if (!attempt) {
    throw createNotFoundError('Attempt');
  }

  if (attempt.status !== 'in_progress') {
    throw createConflictError('Only in-progress attempts can be submitted.');
  }

  const attemptExerciseIds: string[] = attempt.exerciseIds.map(String);

  validateSubmittedExerciseSet(attemptExerciseIds, request.answers);

  const exercises = await getAttemptExercises(attemptExerciseIds);
  const exerciseById = new Map(
    exercises.map((exercise) => [String(exercise._id), exercise]),
  );
  let results: ExerciseScoreResult[];

  try {
    results = attemptExerciseIds.map((exerciseId) => {
      const answer = request.answers.find(
        (submittedAnswer) => submittedAnswer.exerciseId === exerciseId,
      )!;
      const exercise = exerciseById.get(exerciseId)!;

      return scoreExercise(toScorableExercise(exercise), answer);
    });
  } catch (error) {
    convertScoringError(error);
  }

  const submittedAt = new Date();
  const normalizedAnswers = results.map((result) =>
    appendSubmittedAt(result.normalizedAnswer, submittedAt),
  );
  const feedback = results.map((result) =>
    createStoredFeedback(result.feedback, submittedAt),
  );
  const scoreSummary = createAttemptScoreSummary(results);
  const updatedAttempt = await QuizAttemptModel.findOneAndUpdate(
    {
      _id: attemptId,
      learnerId,
      status: 'in_progress',
      deletedAt: null,
    },
    {
      $set: {
        answers: normalizedAnswers,
        feedback,
        scoreSummary,
        submittedAt,
        scoredAt: submittedAt,
        status: 'scored',
      },
    },
    {
      returnDocument: 'after',
      runValidators: true,
    },
  ).lean();

  if (!updatedAttempt) {
    throw createConflictError('Attempt was already submitted.');
  }

  await processScoredAttemptProgress(String(updatedAttempt._id));

  return toQuizAttemptResultDto(updatedAttempt as QuizAttemptSource);
}

export async function getLearnerAssessmentAttemptResult(
  learnerId: string,
  attemptId: string,
) {
  const attempt = await QuizAttemptModel.findOne({
    _id: attemptId,
    learnerId,
    deletedAt: null,
  }).lean();

  if (!attempt) {
    throw createNotFoundError('Attempt');
  }

  if (attempt.status !== 'scored') {
    throw createConflictError('Attempt has not been scored yet.');
  }

  return toQuizAttemptResultDto(attempt as QuizAttemptSource);
}

export async function listLearnerAssessmentAttempts(
  learnerId: string,
  query: LearnerAttemptListQuery,
) {
  const { limit, skip } = getPagination(query);
  const filter = {
    learnerId,
    deletedAt: null,
    ...(query.languageId ? { languageId: query.languageId } : {}),
    ...(query.unitId ? { unitId: query.unitId } : {}),
    ...(query.lessonId ? { lessonId: query.lessonId } : {}),
    ...(query.exerciseId ? { exerciseIds: query.exerciseId } : {}),
    ...(query.status ? { status: query.status } : {}),
  };
  const sortDirection = query.order === 'asc' ? 1 : -1;
  const [attempts, totalItems] = await Promise.all([
    QuizAttemptModel.find(filter)
      .sort({ updatedAt: sortDirection, _id: sortDirection })
      .skip(skip)
      .limit(limit)
      .lean(),
    QuizAttemptModel.countDocuments(filter),
  ]);

  const lessonIds = [
    ...new Set(attempts.map((a) => a.lessonId?.toString()).filter(Boolean)),
  ];
  const languageIds = [
    ...new Set(attempts.map((a) => a.languageId?.toString()).filter(Boolean)),
  ];

  const [lessons, languages] = await Promise.all([
    LessonModel.find({ _id: { $in: lessonIds } }, { title: 1 }).lean(),
    LanguageModel.find({ _id: { $in: languageIds } }, { name: 1 }).lean(),
  ]);

  const lessonMap = new Map<string, string>(
    lessons.map((l) => [l._id.toString(), l.title]),
  );
  const languageMap = new Map<string, string>(
    languages.map((l) => [l._id.toString(), l.name]),
  );

  const items = attempts.map((attempt) => {
    const dto = toQuizAttemptDto(attempt as QuizAttemptSource);
    return {
      ...dto,
      lessonTitle: lessonMap.get(dto.lessonId),
      languageName: languageMap.get(dto.languageId),
    };
  });

  return createPaginatedResult(items, totalItems, query);
}
