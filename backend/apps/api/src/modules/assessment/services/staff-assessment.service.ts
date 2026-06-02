import type {
  AssessmentPerformanceSummary,
  ExerciseFeedback,
  ExercisePerformanceBreakdown,
} from '@lingo/contracts';
import { ExerciseModel, LessonModel, QuizAttemptModel } from '@lingo/database';

import { AppError } from '../../../lib/http/app-error.js';

type AttemptAggregateSource = {
  status: string;
  scoreSummary?: {
    score: number;
    maxScore: number;
    percentage: number;
    passed: boolean;
  } | null;
  feedback?: ExerciseFeedback[] | null;
  updatedAt?: Date | string;
};

const recentAttemptWindowMs = 7 * 24 * 60 * 60 * 1000;

function createNotFoundError(resourceName: string) {
  return new AppError(`${resourceName} was not found.`, {
    code: 'not_found',
    statusCode: 404,
  });
}

function roundPercentage(value: number) {
  return Number(value.toFixed(2));
}

function average(values: number[]) {
  if (values.length === 0) {
    return null;
  }

  return roundPercentage(
    values.reduce((total, value) => total + value, 0) / values.length,
  );
}

function getRecentAttemptCount(attempts: AttemptAggregateSource[]) {
  const cutoff = Date.now() - recentAttemptWindowMs;

  return attempts.filter((attempt) => {
    if (!attempt.updatedAt) {
      return false;
    }

    return new Date(attempt.updatedAt).getTime() >= cutoff;
  }).length;
}

function createBaseSummary(input: {
  attempts: AttemptAggregateSource[];
  lessonId?: string;
  exerciseId?: string;
}): AssessmentPerformanceSummary {
  const scoredAttempts = input.attempts.filter(
    (attempt) => attempt.status === 'scored' && attempt.scoreSummary,
  );
  const passCount = scoredAttempts.filter(
    (attempt) => attempt.scoreSummary?.passed,
  ).length;

  return {
    lessonId: input.lessonId,
    exerciseId: input.exerciseId,
    totalAttempts: input.attempts.length,
    scoredAttempts: scoredAttempts.length,
    averageScore: average(
      scoredAttempts.map((attempt) => attempt.scoreSummary!.score),
    ),
    averagePercentage: average(
      scoredAttempts.map((attempt) => attempt.scoreSummary!.percentage),
    ),
    passCount,
    passRate:
      scoredAttempts.length === 0
        ? null
        : roundPercentage((passCount / scoredAttempts.length) * 100),
    recentAttemptCount: getRecentAttemptCount(input.attempts),
  };
}

function summarizeExerciseFeedback(
  exerciseId: string,
  attempts: AttemptAggregateSource[],
): ExercisePerformanceBreakdown {
  const feedbackItems = attempts
    .flatMap((attempt) => attempt.feedback ?? [])
    .filter((feedback) => String(feedback.exerciseId) === exerciseId);
  const correctCount = feedbackItems.filter(
    (feedback) => feedback.isCorrect,
  ).length;

  return {
    exerciseId,
    totalAnswers: feedbackItems.length,
    correctCount,
    correctRate:
      feedbackItems.length === 0
        ? null
        : roundPercentage((correctCount / feedbackItems.length) * 100),
    averageScore: average(feedbackItems.map((feedback) => feedback.score)),
    averagePercentage: average(
      feedbackItems.map((feedback) => feedback.percentage),
    ),
  };
}

async function getStaffLesson(lessonId: string) {
  const lesson = await LessonModel.findOne({
    _id: lessonId,
    deletedAt: null,
  }).lean();

  if (!lesson) {
    throw createNotFoundError('Lesson');
  }

  return lesson;
}

async function getStaffExercise(exerciseId: string) {
  const exercise = await ExerciseModel.findOne({
    _id: exerciseId,
    deletedAt: null,
  }).lean();

  if (!exercise) {
    throw createNotFoundError('Exercise');
  }

  return exercise;
}

function toAttemptAggregateSource(attempt: unknown): AttemptAggregateSource {
  return attempt as AttemptAggregateSource;
}

export async function getStaffLessonAssessmentPerformance(lessonId: string) {
  await getStaffLesson(lessonId);

  const [attempts, exercises] = await Promise.all([
    QuizAttemptModel.find({
      lessonId,
      deletedAt: null,
    })
      .select({ status: 1, scoreSummary: 1, feedback: 1, updatedAt: 1 })
      .lean(),
    ExerciseModel.find({
      lessonId,
      deletedAt: null,
    })
      .select({ _id: 1 })
      .sort({ order: 1, _id: 1 })
      .lean(),
  ]);
  const aggregateAttempts = attempts.map(toAttemptAggregateSource);

  return {
    ...createBaseSummary({
      attempts: aggregateAttempts,
      lessonId,
    }),
    exerciseBreakdown: exercises.map((exercise) =>
      summarizeExerciseFeedback(String(exercise._id), aggregateAttempts),
    ),
  };
}

export async function getStaffExerciseAssessmentPerformance(
  exerciseId: string,
) {
  const exercise = await getStaffExercise(exerciseId);
  const attempts = await QuizAttemptModel.find({
    exerciseIds: exerciseId,
    deletedAt: null,
  })
    .select({ status: 1, scoreSummary: 1, feedback: 1, updatedAt: 1 })
    .lean();
  const aggregateAttempts = attempts.map(toAttemptAggregateSource);
  const exerciseSummary = summarizeExerciseFeedback(
    exerciseId,
    aggregateAttempts,
  );

  return {
    ...createBaseSummary({
      attempts: aggregateAttempts,
      lessonId: String(exercise.lessonId),
      exerciseId,
    }),
    scoredAttempts: exerciseSummary.totalAnswers,
    averageScore: exerciseSummary.averageScore,
    averagePercentage: exerciseSummary.averagePercentage,
    passCount: exerciseSummary.correctCount,
    passRate: exerciseSummary.correctRate,
  };
}
