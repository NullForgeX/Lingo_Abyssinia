import { z } from 'zod';

import './openapi.js';

import {
  AttemptStatusSchema,
  ObjectIdStringSchema,
  ResourceMetadataSchema,
} from './domain.js';
import {
  PaginationQuerySchema,
  createPaginatedSuccessEnvelopeSchema,
  createSuccessEnvelopeSchema,
} from './http.js';

const AnswerValueSchema = z.union([
  z.string().trim().max(2_000),
  z.number(),
  z.boolean(),
  z.array(z.string().trim().max(500)).max(100),
]);

const SubmittedAnswerSchema = z.object({
  exerciseId: ObjectIdStringSchema,
  value: AnswerValueSchema,
  submittedAt: z.string().datetime().optional(),
}).openapi('SubmittedAnswer', {
  description: 'Bounded learner answer captured for a single exercise.',
});

const ScoreSummarySchema = z.object({
  score: z.number().min(0).max(1_000),
  maxScore: z.number().positive().max(1_000),
  percentage: z.number().min(0).max(100),
  correctCount: z.number().int().nonnegative().optional(),
  totalCount: z.number().int().nonnegative().optional(),
}).openapi('ScoreSummary', {
  description: 'Normalized score summary stored for later progress and reporting logic.',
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
}).openapi('QuizAttempt', {
  description: 'Persisted learner attempt record for lesson or exercise activity.',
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
}).openapi('Progress', {
  description: 'Learner progress rollup storage shape for later aggregation logic.',
});

export const QuizAttemptCreateRequestSchema = QuizAttemptSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
}).extend({
  status: AttemptStatusSchema.default('in_progress'),
  attemptNumber: z.number().int().positive().default(1),
}).openapi('QuizAttemptCreateRequest');
export const QuizAttemptUpdateRequestSchema = QuizAttemptCreateRequestSchema.partial().openapi(
  'QuizAttemptUpdateRequest',
);

export const ProgressCreateRequestSchema = ProgressSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
}).openapi('ProgressCreateRequest');
export const ProgressUpdateRequestSchema = ProgressCreateRequestSchema.partial().openapi(
  'ProgressUpdateRequest',
);

export const LearningRecordListQuerySchema = PaginationQuerySchema.extend({
  learnerId: ObjectIdStringSchema.optional(),
  languageId: ObjectIdStringSchema.optional(),
  unitId: ObjectIdStringSchema.optional(),
  lessonId: ObjectIdStringSchema.optional(),
  status: AttemptStatusSchema.optional(),
  scope: z.enum(['language', 'unit', 'lesson']).optional(),
}).openapi('LearningRecordListQuery', {
  description: 'Shared query shape for later learning record list endpoints.',
});

export const QuizAttemptEnvelopeSchema = createSuccessEnvelopeSchema(QuizAttemptSchema).openapi(
  'QuizAttemptEnvelope',
);
export const QuizAttemptListEnvelopeSchema = createPaginatedSuccessEnvelopeSchema(
  QuizAttemptSchema,
).openapi('QuizAttemptListEnvelope');
export const ProgressEnvelopeSchema = createSuccessEnvelopeSchema(ProgressSchema).openapi(
  'ProgressEnvelope',
);
export const ProgressListEnvelopeSchema = createPaginatedSuccessEnvelopeSchema(
  ProgressSchema,
).openapi('ProgressListEnvelope');

export type SubmittedAnswer = z.infer<typeof SubmittedAnswerSchema>;
export type ScoreSummary = z.infer<typeof ScoreSummarySchema>;
export type QuizAttempt = z.infer<typeof QuizAttemptSchema>;
export type Progress = z.infer<typeof ProgressSchema>;
export type LearningRecordListQuery = z.infer<typeof LearningRecordListQuerySchema>;
