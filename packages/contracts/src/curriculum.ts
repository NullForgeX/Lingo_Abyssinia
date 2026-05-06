import { z } from 'zod';

import './openapi.js';

import {
  ActivationStateSchema,
  ExerciseTypeSchema,
  MediaReferenceSchema,
  ObjectIdStringSchema,
  PublishStateSchema,
  ResourceMetadataSchema,
  SlugSchema,
  createBoundedTextSchema,
} from './domain.js';
import {
  PaginationQuerySchema,
  createPaginatedSuccessEnvelopeSchema,
  createSuccessEnvelopeSchema,
} from './http.js';

const TitleSchema = createBoundedTextSchema({
  min: 1,
  max: 160,
  description: 'Human-readable curriculum resource title.',
  example: 'Beginner Greetings',
});

const SummarySchema = createBoundedTextSchema({
  max: 500,
  description: 'Short learner-facing summary.',
  example: 'Learn common greetings and simple introductions.',
});

const DescriptionSchema = createBoundedTextSchema({
  max: 2_000,
  description: 'Longer curriculum resource description.',
  example: 'This unit introduces foundational greeting phrases and pronunciation patterns.',
});

const ScriptCodeSchema = z.string().trim().min(1).max(80).openapi({
  description: 'Script or writing-system label used by the language.',
  example: 'Ethiopic',
});

const ProficiencyLevelSchema = z.object({
  code: z.string().trim().min(1).max(40).openapi({
    example: 'beginner',
  }),
  label: z.string().trim().min(1).max(80).openapi({
    example: 'Beginner',
  }),
  order: z.number().int().nonnegative().openapi({
    example: 0,
  }),
  description: SummarySchema.optional(),
}).openapi('ProficiencyLevel', {
  description: 'Language proficiency level supported by the curriculum.',
});

const LessonContentBlockSchema = z.object({
  type: z.enum(['text', 'example', 'media']).openapi({
    description: 'Supported v1 lesson content block type.',
    example: 'text',
  }),
  heading: z.string().trim().min(1).max(160).optional().openapi({
    example: 'Greeting pattern',
  }),
  body: z.string().trim().max(5_000).optional().openapi({
    example: 'Use this greeting when meeting someone in the morning.',
  }),
  media: MediaReferenceSchema.optional(),
}).openapi('LessonContentBlock', {
  description: 'Bounded lesson content block used by later content workflows.',
});

const ExerciseOptionSchema = z.object({
  id: z.string().trim().min(1).max(80).openapi({
    example: 'option-a',
  }),
  label: z.string().trim().min(1).max(500).openapi({
    example: 'Selam',
  }),
  media: MediaReferenceSchema.optional(),
}).openapi('ExerciseOption', {
  description: 'Selectable exercise option for supported exercise types.',
});

const ExercisePromptSchema = z.object({
  text: z.string().trim().min(1).max(2_000).openapi({
    example: 'Choose the correct greeting.',
  }),
  media: MediaReferenceSchema.optional(),
}).openapi('ExercisePrompt', {
  description: 'Learner-facing exercise prompt.',
});

const ExerciseScoringSchema = z.object({
  maxScore: z.number().positive().max(1_000).default(1),
  correctOptionIds: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  acceptedAnswers: z.array(z.string().trim().min(1).max(500)).max(50).optional(),
}).openapi('ExerciseScoring', {
  description: 'Phase 02 data shape for later deterministic scoring rules.',
});

export const LanguageSchema = ResourceMetadataSchema.extend({
  name: TitleSchema,
  slug: SlugSchema,
  nativeName: z.string().trim().min(1).max(160).optional().openapi({
    example: 'Amarigna',
  }),
  summary: SummarySchema.optional(),
  description: DescriptionSchema.optional(),
  script: ScriptCodeSchema,
  proficiencyLevels: z.array(ProficiencyLevelSchema).min(1).max(12),
  status: ActivationStateSchema,
  primaryMedia: MediaReferenceSchema.optional(),
}).openapi('Language', {
  description: 'Language catalog resource.',
});

export const UnitSchema = ResourceMetadataSchema.extend({
  languageId: ObjectIdStringSchema,
  title: TitleSchema,
  slug: SlugSchema,
  summary: SummarySchema.optional(),
  description: DescriptionSchema.optional(),
  order: z.number().int().nonnegative(),
  publishState: PublishStateSchema,
  primaryMedia: MediaReferenceSchema.optional(),
}).openapi('Unit', {
  description: 'Ordered curriculum unit within a language.',
});

export const LessonSchema = ResourceMetadataSchema.extend({
  languageId: ObjectIdStringSchema,
  unitId: ObjectIdStringSchema,
  title: TitleSchema,
  slug: SlugSchema,
  summary: SummarySchema.optional(),
  contentBlocks: z.array(LessonContentBlockSchema).max(100).default([]),
  order: z.number().int().nonnegative(),
  publishState: PublishStateSchema,
  estimatedDurationMinutes: z.number().int().positive().max(600).optional(),
  primaryMedia: MediaReferenceSchema.optional(),
}).openapi('Lesson', {
  description: 'Ordered lesson within a curriculum unit.',
});

export const ExerciseSchema = ResourceMetadataSchema.extend({
  lessonId: ObjectIdStringSchema,
  type: ExerciseTypeSchema,
  order: z.number().int().nonnegative(),
  publishState: PublishStateSchema,
  prompt: ExercisePromptSchema,
  options: z.array(ExerciseOptionSchema).max(100).default([]),
  scoring: ExerciseScoringSchema.optional(),
  explanation: z.string().trim().max(2_000).optional(),
}).openapi('Exercise', {
  description: 'Exercise content record linked to a lesson.',
});

export const LanguageCreateRequestSchema = LanguageSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
}).extend({
  status: ActivationStateSchema.default('inactive'),
}).openapi('LanguageCreateRequest');
export const LanguageUpdateRequestSchema = LanguageCreateRequestSchema.partial().openapi(
  'LanguageUpdateRequest',
);
export const UnitCreateRequestSchema = UnitSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
}).extend({
  publishState: PublishStateSchema.default('draft'),
}).openapi('UnitCreateRequest');
export const UnitUpdateRequestSchema = UnitCreateRequestSchema.partial().openapi('UnitUpdateRequest');
export const LessonCreateRequestSchema = LessonSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
}).extend({
  publishState: PublishStateSchema.default('draft'),
}).openapi('LessonCreateRequest');
export const LessonUpdateRequestSchema = LessonCreateRequestSchema.partial().openapi(
  'LessonUpdateRequest',
);
export const ExerciseCreateRequestSchema = ExerciseSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
}).extend({
  publishState: PublishStateSchema.default('draft'),
}).openapi('ExerciseCreateRequest');
export const ExerciseUpdateRequestSchema = ExerciseCreateRequestSchema.partial().openapi(
  'ExerciseUpdateRequest',
);

export const CurriculumListQuerySchema = PaginationQuerySchema.extend({
  languageId: ObjectIdStringSchema.optional(),
  unitId: ObjectIdStringSchema.optional(),
  lessonId: ObjectIdStringSchema.optional(),
  publishState: PublishStateSchema.optional(),
  status: ActivationStateSchema.optional(),
}).openapi('CurriculumListQuery', {
  description: 'Shared query shape for later curriculum list endpoints.',
});

export const LanguageEnvelopeSchema = createSuccessEnvelopeSchema(LanguageSchema).openapi(
  'LanguageEnvelope',
);
export const LanguageListEnvelopeSchema = createPaginatedSuccessEnvelopeSchema(LanguageSchema).openapi(
  'LanguageListEnvelope',
);
export const UnitEnvelopeSchema = createSuccessEnvelopeSchema(UnitSchema).openapi('UnitEnvelope');
export const UnitListEnvelopeSchema = createPaginatedSuccessEnvelopeSchema(UnitSchema).openapi(
  'UnitListEnvelope',
);
export const LessonEnvelopeSchema = createSuccessEnvelopeSchema(LessonSchema).openapi(
  'LessonEnvelope',
);
export const LessonListEnvelopeSchema = createPaginatedSuccessEnvelopeSchema(LessonSchema).openapi(
  'LessonListEnvelope',
);
export const ExerciseEnvelopeSchema = createSuccessEnvelopeSchema(ExerciseSchema).openapi(
  'ExerciseEnvelope',
);
export const ExerciseListEnvelopeSchema = createPaginatedSuccessEnvelopeSchema(ExerciseSchema).openapi(
  'ExerciseListEnvelope',
);

export type Language = z.infer<typeof LanguageSchema>;
export type Unit = z.infer<typeof UnitSchema>;
export type Lesson = z.infer<typeof LessonSchema>;
export type Exercise = z.infer<typeof ExerciseSchema>;
export type CurriculumListQuery = z.infer<typeof CurriculumListQuerySchema>;
