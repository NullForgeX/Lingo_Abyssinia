import { z } from 'zod';

import './openapi.js';

import {
  AttemptStatusSchema,
  ExerciseTypeSchema,
  ObjectIdStringSchema,
  ResourceMetadataSchema,
} from './domain.js';
import {
  PaginationQuerySchema,
  createPaginatedListSchema,
  createPaginatedSuccessEnvelopeSchema,
  createSuccessEnvelopeSchema,
} from './http.js';
import {
  LearnerExerciseDtoSchema,
  LearnerLanguageSummaryDtoSchema,
  LearnerLessonDetailDtoSchema,
} from './curriculum.js';

const ExerciseOptionIdSchema = z.string().trim().min(1).max(80);
const TextAnswerSchema = z.string().trim().min(1).max(2_000);

function createUniqueExerciseOptionIdsSchema(max: number) {
  return z
    .array(ExerciseOptionIdSchema)
    .min(1)
    .max(max)
    .superRefine((optionIds, context) => {
      const seen = new Set<string>();

      optionIds.forEach((optionId, index) => {
        if (seen.has(optionId)) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Duplicate option id in answer payload.',
            path: [index],
          });
        }

        seen.add(optionId);
      });
    });
}

const MultipleChoiceAnswerSubmissionSchema = z
  .object({
    type: z.literal('multiple_choice'),
    exerciseId: ObjectIdStringSchema,
    selectedOptionIds: createUniqueExerciseOptionIdsSchema(20),
  })
  .strict()
  .openapi('MultipleChoiceAnswerSubmission', {
    description: 'Learner answer for a multiple-choice exercise.',
  });

const MatchingPairSubmissionSchema = z
  .object({
    leftOptionId: ExerciseOptionIdSchema,
    rightOptionId: ExerciseOptionIdSchema,
  })
  .strict()
  .openapi('MatchingPairSubmission', {
    description: 'Single learner-created matching pair.',
  });

const MatchingAnswerSubmissionSchema = z
  .object({
    type: z.literal('matching'),
    exerciseId: ObjectIdStringSchema,
    pairs: z.array(MatchingPairSubmissionSchema).min(1).max(100),
  })
  .strict()
  .openapi('MatchingAnswerSubmission', {
    description: 'Learner answer for a matching exercise.',
  });

const ListeningAnswerSubmissionBaseSchema = z
  .object({
    type: z.literal('listening'),
    exerciseId: ObjectIdStringSchema,
    selectedOptionIds: createUniqueExerciseOptionIdsSchema(20).optional(),
    response: TextAnswerSchema.optional(),
  })
  .strict()
  .openapi('ListeningAnswerSubmission', {
    description:
      'Learner selected-option or text response for a listening exercise.',
  });

const TextInputAnswerSubmissionSchema = z
  .object({
    type: z.literal('text_input'),
    exerciseId: ObjectIdStringSchema,
    response: TextAnswerSchema,
  })
  .strict()
  .openapi('TextInputAnswerSubmission', {
    description: 'Learner answer for a bounded free-text exercise.',
  });

const OrderingAnswerSubmissionSchema = z
  .object({
    type: z.literal('ordering'),
    exerciseId: ObjectIdStringSchema,
    orderedOptionIds: createUniqueExerciseOptionIdsSchema(100),
  })
  .strict()
  .openapi('OrderingAnswerSubmission', {
    description: 'Learner answer for an ordering exercise.',
  });

export const LearnerAnswerSubmissionSchema = z
  .discriminatedUnion('type', [
    MultipleChoiceAnswerSubmissionSchema,
    MatchingAnswerSubmissionSchema,
    ListeningAnswerSubmissionBaseSchema,
    TextInputAnswerSubmissionSchema,
    OrderingAnswerSubmissionSchema,
  ])
  .superRefine((answer, context) => {
    if (
      answer.type === 'listening' &&
      !answer.selectedOptionIds &&
      !answer.response
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          'Listening answers must include selectedOptionIds or response.',
        path: ['response'],
      });
    }
  })
  .openapi('LearnerAnswerSubmission', {
    description:
      'Type-specific learner answer submitted for deterministic scoring.',
  });

export const SubmittedAnswerSchema = LearnerAnswerSubmissionSchema.and(
  z.object({
    submittedAt: z.string().datetime().optional(),
  }),
).openapi('SubmittedAnswer', {
  description: 'Bounded learner answer captured for a single exercise.',
});

export const ScoreSummarySchema = z
  .object({
    score: z.number().min(0).max(1_000),
    maxScore: z.number().positive().max(1_000),
    percentage: z.number().min(0).max(100),
    passed: z.boolean(),
    correctCount: z.number().int().nonnegative().optional(),
    totalCount: z.number().int().nonnegative().optional(),
  })
  .openapi('ScoreSummary', {
    description:
      'Normalized score summary stored for later progress and reporting logic.',
  });

export const ExerciseFeedbackSchema = z
  .object({
    exerciseId: ObjectIdStringSchema,
    type: ExerciseTypeSchema,
    submittedAnswer: LearnerAnswerSubmissionSchema,
    isCorrect: z.boolean(),
    score: z.number().min(0).max(1_000),
    maxScore: z.number().positive().max(1_000),
    percentage: z.number().min(0).max(100),
    correctOptionIds: z.array(ExerciseOptionIdSchema).max(100).optional(),
    acceptedAnswers: z
      .array(z.string().trim().min(1).max(500))
      .max(50)
      .optional(),
    explanation: z.string().trim().max(2_000).optional(),
  })
  .openapi('ExerciseFeedback', {
    description:
      'Post-submission feedback for one exercise. Only returned after scoring.',
  });

export const QuizAttemptSchema = ResourceMetadataSchema.extend({
  learnerId: ObjectIdStringSchema,
  languageId: ObjectIdStringSchema,
  unitId: ObjectIdStringSchema.optional(),
  lessonId: ObjectIdStringSchema,
  exerciseIds: z.array(ObjectIdStringSchema).min(1).max(200),
  attemptNumber: z.number().int().positive(),
  status: AttemptStatusSchema,
  answers: z.array(SubmittedAnswerSchema).max(200).default([]),
  scoreSummary: ScoreSummarySchema.nullable().default(null),
  startedAt: z.string().datetime(),
  submittedAt: z.string().datetime().nullable().default(null),
  scoredAt: z.string().datetime().nullable().default(null),
  lessonTitle: z.string().optional(),
  languageName: z.string().optional(),
}).openapi('QuizAttempt', {
  description:
    'Persisted learner attempt record for lesson or exercise activity.',
});

export const LessonAssessmentRuntimeSchema = z
  .object({
    lesson: LearnerLessonDetailDtoSchema,
    exercises: z.array(LearnerExerciseDtoSchema).max(200),
    activeAttempt: QuizAttemptSchema.nullable().default(null),
  })
  .openapi('LessonAssessmentRuntime', {
    description:
      'Learner-safe lesson assessment runtime payload with exercises and no scoring answer keys.',
  });

export const AttemptStartRequestSchema = z
  .object({
    exerciseIds: z
      .array(ObjectIdStringSchema)
      .min(1)
      .max(200)
      .superRefine((exerciseIds, context) => {
        const seen = new Set<string>();

        exerciseIds.forEach((exerciseId, index) => {
          if (seen.has(exerciseId)) {
            context.addIssue({
              code: z.ZodIssueCode.custom,
              message: 'Duplicate exercise id in attempt start payload.',
              path: [index],
            });
          }

          seen.add(exerciseId);
        });
      })
      .optional(),
  })
  .strict()
  .openapi('AttemptStartRequest', {
    description:
      'Optional exercise subset for starting a lesson attempt. Omit to attempt all published lesson exercises.',
  });

export const AttemptSubmitRequestSchema = z
  .object({
    answers: z.array(LearnerAnswerSubmissionSchema).min(1).max(200),
    clientCompletedAt: z.string().datetime().optional(),
  })
  .strict()
  .openapi('AttemptSubmitRequest', {
    description:
      'Bounded answer submission payload for scoring an in-progress attempt.',
  });

export const QuizAttemptResultSchema = z
  .object({
    attempt: QuizAttemptSchema,
    feedback: z.array(ExerciseFeedbackSchema).max(200),
  })
  .openapi('QuizAttemptResult', {
    description: 'Scored attempt plus exercise-level learner feedback.',
  });

export const ProgressSchema = ResourceMetadataSchema.extend({
  learnerId: ObjectIdStringSchema,
  languageId: ObjectIdStringSchema,
  unitId: ObjectIdStringSchema.optional(),
  lessonId: ObjectIdStringSchema.optional(),
  scope: z.enum(['language', 'unit', 'lesson']).openapi({
    description: 'Granularity of the progress rollup.',
    example: 'lesson',
  }),
  completionPercentage: z.number().min(0).max(100).default(0),
  completedLessonCount: z.number().int().nonnegative().default(0),
  totalLessonCount: z.number().int().nonnegative().default(0),
  lastActivityAt: z.string().datetime().nullable().default(null),
  completedAt: z.string().datetime().nullable().default(null),
  lessonTitle: z.string().optional(),
  languageName: z.string().optional(),
}).openapi('Progress', {
  description:
    'Learner progress rollup storage shape for later aggregation logic.',
});

export const ProgressScopeSchema = z.enum(['language', 'unit', 'lesson']).openapi(
  'ProgressScope',
  {
    description: 'Granularity of a learner progress rollup.',
    example: 'language',
  },
);

export const LearnerStreakSchema = z
  .object({
    currentDays: z.number().int().nonnegative(),
    longestDays: z.number().int().nonnegative(),
    lastActivityDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  })
  .openapi('LearnerStreak', {
    description: 'Derived day-level activity streak state.',
  });

export const LearnerXpSummarySchema = z
  .object({
    totalXp: z.number().int().nonnegative(),
    lessonCompletionXp: z.number().int().nonnegative(),
    assessmentXp: z.number().int().nonnegative(),
    badgeXp: z.number().int().nonnegative(),
  })
  .openapi('LearnerXpSummary', {
    description: 'Learner XP totals derived from scored attempts and badges.',
  });

export const LearnerBadgeAwardSchema = z
  .object({
    id: ObjectIdStringSchema,
    badgeId: ObjectIdStringSchema,
    code: z.string().trim().min(1).max(120),
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(1_000).optional(),
    criteriaSummary: z.string().trim().min(1).max(1_000),
    points: z.number().int().nonnegative().max(100_000),
    awardedAt: z.string().datetime(),
  })
  .openapi('LearnerBadgeAward', {
    description: 'Learner-safe badge award with definition details.',
  });

export const CertificateSummarySchema = z
  .object({
    id: ObjectIdStringSchema,
    languageId: ObjectIdStringSchema,
    unitId: ObjectIdStringSchema.optional(),
    status: z.enum(['pending', 'issued', 'revoked']),
    issuedAt: z.string().datetime().nullable(),
    verificationCode: z.string().trim().min(8).max(120),
    verificationUrl: z.string().trim().url().max(2_048).optional(),
    completionPercentage: z.number().min(0).max(100),
  })
  .openapi('CertificateSummary', {
    description: 'Learner-safe certificate retrieval summary.',
  });

export const LearnerDashboardSchema = z
  .object({
    learnerId: ObjectIdStringSchema,
    generatedAt: z.string().datetime(),
    preferredLanguage: LearnerLanguageSummaryDtoSchema.nullable().optional(),
    xp: LearnerXpSummarySchema,
    streak: LearnerStreakSchema,
    progress: z.array(ProgressSchema).max(500),
    recentAttempts: z.array(QuizAttemptSchema).max(10),
    badges: z.array(LearnerBadgeAwardSchema).max(20),
    certificates: z.array(CertificateSummarySchema).max(20),
  })
  .openapi('LearnerDashboard', {
    description:
      'Learner dashboard rollup for progress, activity, rewards, and certificates.',
  });

export const LeaderboardEntrySchema = z
  .object({
    rank: z.number().int().positive(),
    learnerId: ObjectIdStringSchema,
    displayName: z.string().trim().min(1).max(160),
    totalXp: z.number().int().nonnegative(),
    completedLessonCount: z.number().int().nonnegative(),
    badgeCount: z.number().int().nonnegative(),
  })
  .openapi('LeaderboardEntry', {
    description: 'Privacy-safe learner leaderboard row.',
  });

export const LeaderboardQuerySchema = PaginationQuerySchema.extend({
  languageId: ObjectIdStringSchema.optional(),
})
  .strict()
  .openapi('LeaderboardQuery', {
    description: 'Leaderboard filters. Defaults to global learner ranking.',
  });

export const DateWindowQuerySchema = PaginationQuerySchema.extend({
  languageId: ObjectIdStringSchema.optional(),
  unitId: ObjectIdStringSchema.optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
})
  .strict()
  .openapi('DateWindowQuery', {
    description: 'Standard date-window and hierarchy filters for reports.',
  });

export const StaffProgressReportSchema = z
  .object({
    generatedAt: z.string().datetime(),
    totalLearners: z.number().int().nonnegative(),
    activeLearners: z.number().int().nonnegative(),
    completedLessons: z.number().int().nonnegative(),
    averageCompletionPercentage: z.number().min(0).max(100).nullable(),
    averageAssessmentPercentage: z.number().min(0).max(100).nullable(),
    certificatesIssued: z.number().int().nonnegative(),
  })
  .openapi('StaffProgressReport', {
    description:
      'Staff-safe engagement, completion, performance, and certificate summary.',
  });

export const QuizAttemptCreateRequestSchema = QuizAttemptSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
})
  .extend({
    status: AttemptStatusSchema.default('in_progress'),
    attemptNumber: z.number().int().positive().default(1),
  })
  .openapi('QuizAttemptCreateRequest');
export const QuizAttemptUpdateRequestSchema =
  QuizAttemptCreateRequestSchema.partial().openapi('QuizAttemptUpdateRequest');

export const ProgressCreateRequestSchema = ProgressSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
}).openapi('ProgressCreateRequest');
export const ProgressUpdateRequestSchema =
  ProgressCreateRequestSchema.partial().openapi('ProgressUpdateRequest');

export const LearningRecordListQuerySchema = PaginationQuerySchema.extend({
  learnerId: ObjectIdStringSchema.optional(),
  languageId: ObjectIdStringSchema.optional(),
  unitId: ObjectIdStringSchema.optional(),
  lessonId: ObjectIdStringSchema.optional(),
  exerciseId: ObjectIdStringSchema.optional(),
  status: AttemptStatusSchema.optional(),
  scope: z.enum(['language', 'unit', 'lesson']).optional(),
}).openapi('LearningRecordListQuery', {
  description: 'Shared query shape for later learning record list endpoints.',
});

export const LearnerAttemptListQuerySchema = PaginationQuerySchema.extend({
  languageId: ObjectIdStringSchema.optional(),
  unitId: ObjectIdStringSchema.optional(),
  lessonId: ObjectIdStringSchema.optional(),
  exerciseId: ObjectIdStringSchema.optional(),
  status: AttemptStatusSchema.optional(),
})
  .strict()
  .openapi('LearnerAttemptListQuery', {
    description: 'Learner-owned attempt history filters.',
  });

export const ExercisePerformanceBreakdownSchema = z
  .object({
    exerciseId: ObjectIdStringSchema,
    totalAnswers: z.number().int().nonnegative(),
    correctCount: z.number().int().nonnegative(),
    correctRate: z.number().min(0).max(100).nullable(),
    averageScore: z.number().min(0).max(1_000).nullable(),
    averagePercentage: z.number().min(0).max(100).nullable(),
  })
  .openapi('ExercisePerformanceBreakdown', {
    description:
      'Aggregate correctness and scoring summary for one exercise without raw answers.',
  });

export const AssessmentPerformanceSummarySchema = z
  .object({
    lessonId: ObjectIdStringSchema.optional(),
    exerciseId: ObjectIdStringSchema.optional(),
    totalAttempts: z.number().int().nonnegative(),
    scoredAttempts: z.number().int().nonnegative(),
    averageScore: z.number().min(0).max(1_000).nullable(),
    averagePercentage: z.number().min(0).max(100).nullable(),
    passCount: z.number().int().nonnegative(),
    passRate: z.number().min(0).max(100).nullable(),
    recentAttemptCount: z.number().int().nonnegative(),
    exerciseBreakdown: z
      .array(ExercisePerformanceBreakdownSchema)
      .max(200)
      .optional(),
  })
  .openapi('AssessmentPerformanceSummary', {
    description:
      'Staff-safe aggregate assessment performance summary without learner raw answers.',
  });

export const QuizAttemptEnvelopeSchema = createSuccessEnvelopeSchema(
  QuizAttemptSchema,
).openapi('QuizAttemptEnvelope');
export const QuizAttemptListEnvelopeSchema =
  createPaginatedSuccessEnvelopeSchema(QuizAttemptSchema).openapi(
    'QuizAttemptListEnvelope',
  );
export const ProgressEnvelopeSchema =
  createSuccessEnvelopeSchema(ProgressSchema).openapi('ProgressEnvelope');
export const ProgressListEnvelopeSchema = createSuccessEnvelopeSchema(
  z.array(ProgressSchema).max(500),
).openapi('ProgressListEnvelope');
export const LessonAssessmentRuntimeEnvelopeSchema =
  createSuccessEnvelopeSchema(LessonAssessmentRuntimeSchema).openapi(
    'LessonAssessmentRuntimeEnvelope',
  );
export const QuizAttemptResultEnvelopeSchema = createSuccessEnvelopeSchema(
  QuizAttemptResultSchema,
).openapi('QuizAttemptResultEnvelope');
export const LearnerAttemptListEnvelopeSchema = createSuccessEnvelopeSchema(
  createPaginatedListSchema(QuizAttemptSchema),
).openapi('LearnerAttemptListEnvelope');
export const AssessmentPerformanceSummaryEnvelopeSchema =
  createSuccessEnvelopeSchema(AssessmentPerformanceSummarySchema).openapi(
    'AssessmentPerformanceSummaryEnvelope',
  );
export const LearnerDashboardEnvelopeSchema = createSuccessEnvelopeSchema(
  LearnerDashboardSchema,
).openapi('LearnerDashboardEnvelope');
export const LearnerBadgeAwardListEnvelopeSchema =
  createPaginatedSuccessEnvelopeSchema(LearnerBadgeAwardSchema).openapi(
    'LearnerBadgeAwardListEnvelope',
  );
export const CertificateSummaryEnvelopeSchema = createSuccessEnvelopeSchema(
  CertificateSummarySchema,
).openapi('CertificateSummaryEnvelope');
export const CertificateSummaryListEnvelopeSchema =
  createPaginatedSuccessEnvelopeSchema(CertificateSummarySchema).openapi(
    'CertificateSummaryListEnvelope',
  );
export const LeaderboardListEnvelopeSchema = createSuccessEnvelopeSchema(
  createPaginatedListSchema(LeaderboardEntrySchema),
).openapi('LeaderboardListEnvelope');
export const StaffProgressReportEnvelopeSchema = createSuccessEnvelopeSchema(
  StaffProgressReportSchema,
).openapi('StaffProgressReportEnvelope');

export type SubmittedAnswer = z.infer<typeof SubmittedAnswerSchema>;
export type ScoreSummary = z.infer<typeof ScoreSummarySchema>;
export type LearnerAnswerSubmission = z.infer<
  typeof LearnerAnswerSubmissionSchema
>;
export type ExerciseFeedback = z.infer<typeof ExerciseFeedbackSchema>;
export type QuizAttempt = z.infer<typeof QuizAttemptSchema>;
export type LessonAssessmentRuntime = z.infer<
  typeof LessonAssessmentRuntimeSchema
>;
export type AttemptStartRequest = z.infer<typeof AttemptStartRequestSchema>;
export type AttemptSubmitRequest = z.infer<typeof AttemptSubmitRequestSchema>;
export type QuizAttemptResult = z.infer<typeof QuizAttemptResultSchema>;
export type Progress = z.infer<typeof ProgressSchema>;
export type LearnerDashboard = z.infer<typeof LearnerDashboardSchema>;
export type LearnerStreak = z.infer<typeof LearnerStreakSchema>;
export type LearnerXpSummary = z.infer<typeof LearnerXpSummarySchema>;
export type LearnerBadgeAward = z.infer<typeof LearnerBadgeAwardSchema>;
export type CertificateSummary = z.infer<typeof CertificateSummarySchema>;
export type LeaderboardEntry = z.infer<typeof LeaderboardEntrySchema>;
export type LeaderboardQuery = z.infer<typeof LeaderboardQuerySchema>;
export type DateWindowQuery = z.infer<typeof DateWindowQuerySchema>;
export type StaffProgressReport = z.infer<typeof StaffProgressReportSchema>;
export type LearningRecordListQuery = z.infer<
  typeof LearningRecordListQuerySchema
>;
export type LearnerAttemptListQuery = z.infer<
  typeof LearnerAttemptListQuerySchema
>;
export type ExercisePerformanceBreakdown = z.infer<
  typeof ExercisePerformanceBreakdownSchema
>;
export type AssessmentPerformanceSummary = z.infer<
  typeof AssessmentPerformanceSummarySchema
>;
