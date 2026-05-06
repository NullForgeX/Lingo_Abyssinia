import { describe, expect, it } from 'vitest';

import {
  LearningRecordListQuerySchema,
  ProgressCreateRequestSchema,
  QuizAttemptCreateRequestSchema,
} from './learning.js';

describe('learning record contracts', () => {
  const learnerId = '6804d0f4f89d4b82ce0f8b01';
  const languageId = '6804d0f4f89d4b82ce0f8b02';
  const unitId = '6804d0f4f89d4b82ce0f8b03';
  const lessonId = '6804d0f4f89d4b82ce0f8b04';
  const exerciseId = '6804d0f4f89d4b82ce0f8b05';

  it('validates quiz attempt create payloads with defaults', () => {
    const attempt = QuizAttemptCreateRequestSchema.parse({
      learnerId,
      languageId,
      unitId,
      lessonId,
      exerciseIds: [exerciseId],
      answers: [{ exerciseId, value: 'Selam' }],
      startedAt: '2026-04-20T12:34:56.000Z',
    });

    expect(attempt.status).toBe('in_progress');
    expect(attempt.attemptNumber).toBe(1);
    expect(attempt.scoreSummary).toBeNull();
  });

  it('bounds quiz attempt answer and score payloads', () => {
    expect(() =>
      QuizAttemptCreateRequestSchema.parse({
        learnerId,
        languageId,
        lessonId,
        exerciseIds: [],
        startedAt: '2026-04-20T12:34:56.000Z',
      }),
    ).toThrow();

    expect(() =>
      QuizAttemptCreateRequestSchema.parse({
        learnerId,
        languageId,
        lessonId,
        exerciseIds: [exerciseId],
        answers: Array.from({ length: 201 }, () => ({ exerciseId, value: 'answer' })),
        startedAt: '2026-04-20T12:34:56.000Z',
      }),
    ).toThrow();

    expect(() =>
      QuizAttemptCreateRequestSchema.parse({
        learnerId,
        languageId,
        lessonId,
        exerciseIds: [exerciseId],
        scoreSummary: { score: 1, maxScore: 0, percentage: 100 },
        startedAt: '2026-04-20T12:34:56.000Z',
      }),
    ).toThrow();
  });

  it('validates progress rollup payloads', () => {
    const progress = ProgressCreateRequestSchema.parse({
      learnerId,
      languageId,
      unitId,
      lessonId,
      scope: 'lesson',
      completionPercentage: 50,
      completedLessonCount: 1,
      totalLessonCount: 2,
    });

    expect(progress.completionPercentage).toBe(50);
    expect(progress.lastActivityAt).toBeNull();

    expect(() =>
      ProgressCreateRequestSchema.parse({
        learnerId,
        languageId,
        scope: 'lesson',
        completionPercentage: 101,
      }),
    ).toThrow();
  });

  it('supports learning list query filters', () => {
    expect(
      LearningRecordListQuerySchema.parse({
        learnerId,
        languageId,
        lessonId,
        status: 'scored',
        page: '2',
      }),
    ).toEqual({
      learnerId,
      languageId,
      lessonId,
      status: 'scored',
      page: 2,
      pageSize: 20,
      order: 'desc',
    });
  });
});
