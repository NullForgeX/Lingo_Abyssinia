import { describe, expect, it } from 'vitest';

import {
  AttemptStartRequestSchema,
  AttemptSubmitRequestSchema,
  AssessmentPerformanceSummarySchema,
  DateWindowQuerySchema,
  LeaderboardQuerySchema,
  LearnerDashboardSchema,
  LearnerAnswerSubmissionSchema,
  LearnerAttemptListQuerySchema,
  LessonAssessmentRuntimeSchema,
  LearningRecordListQuerySchema,
  ProgressCreateRequestSchema,
  QuizAttemptCreateRequestSchema,
  QuizAttemptResultSchema,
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
      answers: [{ type: 'text_input', exerciseId, response: 'Selam' }],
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
        answers: Array.from({ length: 201 }, () => ({
          type: 'text_input',
          exerciseId,
          response: 'answer',
        })),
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

  it('validates type-specific learner answer submissions', () => {
    expect(
      LearnerAnswerSubmissionSchema.parse({
        type: 'multiple_choice',
        exerciseId,
        selectedOptionIds: ['option-a'],
      }),
    ).toEqual({
      type: 'multiple_choice',
      exerciseId,
      selectedOptionIds: ['option-a'],
    });

    expect(
      LearnerAnswerSubmissionSchema.parse({
        type: 'matching',
        exerciseId,
        pairs: [{ leftOptionId: 'word-selam', rightOptionId: 'meaning-hello' }],
      }),
    ).toEqual({
      type: 'matching',
      exerciseId,
      pairs: [{ leftOptionId: 'word-selam', rightOptionId: 'meaning-hello' }],
    });

    expect(
      LearnerAnswerSubmissionSchema.parse({
        type: 'listening',
        exerciseId,
        selectedOptionIds: ['audio-choice-a'],
      }),
    ).toEqual({
      type: 'listening',
      exerciseId,
      selectedOptionIds: ['audio-choice-a'],
    });

    expect(() =>
      LearnerAnswerSubmissionSchema.parse({
        type: 'multiple_choice',
        exerciseId,
        response: 'Selam',
      }),
    ).toThrow();

    expect(() =>
      LearnerAnswerSubmissionSchema.parse({
        type: 'text_input',
        exerciseId,
        response: '',
      }),
    ).toThrow();

    expect(() =>
      LearnerAnswerSubmissionSchema.parse({
        type: 'unsupported',
        exerciseId,
        response: 'Selam',
      }),
    ).toThrow();

    expect(() =>
      LearnerAnswerSubmissionSchema.parse({
        type: 'multiple_choice',
        exerciseId,
        selectedOptionIds: ['option-a', 'option-a'],
      }),
    ).toThrow();

    expect(() =>
      LearnerAnswerSubmissionSchema.parse({
        type: 'listening',
        exerciseId,
      }),
    ).toThrow();
  });

  it('validates attempt start and submission request contracts', () => {
    expect(AttemptStartRequestSchema.parse({})).toEqual({});
    expect(AttemptStartRequestSchema.parse({ exerciseIds: [exerciseId] })).toEqual({
      exerciseIds: [exerciseId],
    });
    expect(() =>
      AttemptStartRequestSchema.parse({ exerciseIds: [exerciseId, exerciseId] }),
    ).toThrow();

    expect(
      AttemptSubmitRequestSchema.parse({
        clientCompletedAt: '2026-04-20T12:35:56.000Z',
        answers: [
          {
            type: 'ordering',
            exerciseId,
            orderedOptionIds: ['first', 'second'],
          },
          {
            type: 'listening',
            exerciseId,
            selectedOptionIds: ['choice-a'],
          },
        ],
      }),
    ).toEqual({
      clientCompletedAt: '2026-04-20T12:35:56.000Z',
      answers: [
        {
          type: 'ordering',
          exerciseId,
          orderedOptionIds: ['first', 'second'],
        },
        {
          type: 'listening',
          exerciseId,
          selectedOptionIds: ['choice-a'],
        },
      ],
    });

    expect(() => AttemptSubmitRequestSchema.parse({ answers: [] })).toThrow();
  });

  it('validates scored attempt result feedback', () => {
    const result = QuizAttemptResultSchema.parse({
      attempt: {
        id: '6804d0f4f89d4b82ce0f8b06',
        learnerId,
        languageId,
        unitId,
        lessonId,
        exerciseIds: [exerciseId],
        attemptNumber: 1,
        status: 'scored',
        answers: [{ type: 'text_input', exerciseId, response: 'Selam' }],
        scoreSummary: {
          score: 1,
          maxScore: 1,
          percentage: 100,
          passed: true,
          correctCount: 1,
          totalCount: 1,
        },
        startedAt: '2026-04-20T12:34:56.000Z',
        submittedAt: '2026-04-20T12:35:56.000Z',
        scoredAt: '2026-04-20T12:35:56.000Z',
        createdAt: '2026-04-20T12:34:56.000Z',
        updatedAt: '2026-04-20T12:35:56.000Z',
      },
      feedback: [
        {
          exerciseId,
          type: 'text_input',
          submittedAnswer: { type: 'text_input', exerciseId, response: 'Selam' },
          isCorrect: true,
          score: 1,
          maxScore: 1,
          percentage: 100,
          acceptedAnswers: ['Selam'],
          explanation: 'A common greeting.',
        },
      ],
    });

    expect(result.feedback[0]?.isCorrect).toBe(true);
  });

  it('keeps learner assessment runtime payloads free of scoring keys', () => {
    const runtime = LessonAssessmentRuntimeSchema.parse({
      lesson: {
        id: lessonId,
        languageId,
        unitId,
        title: 'Morning Greetings',
        slug: 'morning-greetings',
        order: 0,
        contentBlocks: [{ type: 'text', body: 'Selam' }],
        createdAt: '2026-04-20T12:34:56.000Z',
        updatedAt: '2026-04-20T12:34:56.000Z',
      },
      exercises: [
        {
          id: exerciseId,
          lessonId,
          type: 'multiple_choice',
          order: 0,
          prompt: { text: 'Choose the greeting.' },
          options: [{ id: 'a', label: 'Selam' }],
          scoring: { maxScore: 1, correctOptionIds: ['a'] },
          createdAt: '2026-04-20T12:34:56.000Z',
          updatedAt: '2026-04-20T12:34:56.000Z',
        },
      ],
    });

    expect(runtime.exercises[0]).not.toHaveProperty('scoring');
    expect(runtime.activeAttempt).toBeNull();
  });

  it('validates staff-safe aggregate assessment summaries', () => {
    const summary = AssessmentPerformanceSummarySchema.parse({
      lessonId,
      totalAttempts: 10,
      scoredAttempts: 8,
      averageScore: 7.5,
      averagePercentage: 75,
      passCount: 6,
      passRate: 60,
      recentAttemptCount: 3,
      exerciseBreakdown: [
        {
          exerciseId,
          totalAnswers: 8,
          correctCount: 6,
          correctRate: 75,
          averageScore: 0.75,
          averagePercentage: 75,
        },
      ],
    });

    expect(summary).not.toHaveProperty('answers');
    expect(summary.exerciseBreakdown?.[0]).not.toHaveProperty('learnerId');
    expect(summary.passRate).toBe(60);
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

  it('validates learner dashboard reward and progress contracts', () => {
    const dashboard = LearnerDashboardSchema.parse({
      learnerId,
      generatedAt: '2026-04-20T12:40:56.000Z',
      xp: {
        totalXp: 175,
        lessonCompletionXp: 100,
        assessmentXp: 50,
        badgeXp: 25,
      },
      streak: {
        currentDays: 2,
        longestDays: 4,
        lastActivityDate: '2026-04-20',
      },
      progress: [
        {
          id: '6804d0f4f89d4b82ce0f8b06',
          learnerId,
          languageId,
          unitId,
          lessonId,
          scope: 'lesson',
          completionPercentage: 100,
          completedLessonCount: 1,
          totalLessonCount: 1,
          lastActivityAt: '2026-04-20T12:35:56.000Z',
          completedAt: '2026-04-20T12:35:56.000Z',
          createdAt: '2026-04-20T12:35:56.000Z',
          updatedAt: '2026-04-20T12:35:56.000Z',
        },
      ],
      recentAttempts: [],
      badges: [
        {
          id: '6804d0f4f89d4b82ce0f8b07',
          badgeId: '6804d0f4f89d4b82ce0f8b08',
          code: 'first-lesson',
          name: 'First Lesson',
          criteriaSummary: 'Complete one lesson.',
          points: 25,
          awardedAt: '2026-04-20T12:35:56.000Z',
        },
      ],
      certificates: [
        {
          id: '6804d0f4f89d4b82ce0f8b09',
          languageId,
          status: 'issued',
          issuedAt: '2026-04-20T12:35:56.000Z',
          verificationCode: 'LINGO-6804D0F4',
          completionPercentage: 100,
        },
      ],
    });

    expect(dashboard.xp.totalXp).toBe(175);
    expect(dashboard.badges[0]?.code).toBe('first-lesson');
    expect(dashboard.certificates[0]?.status).toBe('issued');

    expect(() =>
      LearnerDashboardSchema.parse({
        ...dashboard,
        streak: { currentDays: 1, longestDays: 1, lastActivityDate: 'today' },
      }),
    ).toThrow();
  });

  it('validates leaderboard and report filters', () => {
    expect(
      LeaderboardQuerySchema.parse({
        languageId,
        pageSize: '5',
      }),
    ).toEqual({
      languageId,
      page: 1,
      pageSize: 5,
      order: 'desc',
    });

    expect(
      DateWindowQuerySchema.parse({
        languageId,
        from: '2026-04-01T00:00:00.000Z',
        to: '2026-04-30T23:59:59.000Z',
      }),
    ).toEqual({
      languageId,
      from: '2026-04-01T00:00:00.000Z',
      to: '2026-04-30T23:59:59.000Z',
      page: 1,
      pageSize: 20,
      order: 'desc',
    });
  });

  it('supports learning list query filters', () => {
    expect(
      LearningRecordListQuerySchema.parse({
        learnerId,
        languageId,
        lessonId,
        exerciseId,
        status: 'scored',
        page: '2',
      }),
    ).toEqual({
      learnerId,
      languageId,
      lessonId,
      exerciseId,
      status: 'scored',
      page: 2,
      pageSize: 20,
      order: 'desc',
    });

    expect(
      LearnerAttemptListQuerySchema.parse({
        languageId,
        lessonId,
        status: 'in_progress',
      }),
    ).toEqual({
      languageId,
      lessonId,
      status: 'in_progress',
      page: 1,
      pageSize: 20,
      order: 'desc',
    });
  });
});
