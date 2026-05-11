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
  createPaginatedListSchema,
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
  example:
    'This unit introduces foundational greeting phrases and pronunciation patterns.',
});

const ScriptCodeSchema = z.string().trim().min(1).max(80).openapi({
  description: 'Script or writing-system label used by the language.',
  example: 'Ethiopic',
});

const ProficiencyLevelSchema = z
  .object({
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
  })
  .openapi('ProficiencyLevel', {
    description: 'Language proficiency level supported by the curriculum.',
  });

const LessonContentBlockSchema = z
  .object({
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
  })
  .openapi('LessonContentBlock', {
    description:
      'Bounded lesson content block used by later content workflows.',
  });

const ExerciseOptionSchema = z
  .object({
    id: z.string().trim().min(1).max(80).openapi({
      example: 'option-a',
    }),
    label: z.string().trim().min(1).max(500).openapi({
      example: 'Selam',
    }),
    media: MediaReferenceSchema.optional(),
  })
  .openapi('ExerciseOption', {
    description: 'Selectable exercise option for supported exercise types.',
  });

const ExercisePromptSchema = z
  .object({
    text: z.string().trim().min(1).max(2_000).openapi({
      example: 'Choose the correct greeting.',
    }),
    media: MediaReferenceSchema.optional(),
  })
  .openapi('ExercisePrompt', {
    description: 'Learner-facing exercise prompt.',
  });

const ExerciseScoringSchema = z
  .object({
    maxScore: z.number().positive().max(1_000).default(1),
    correctOptionIds: z
      .array(z.string().trim().min(1).max(80))
      .max(20)
      .optional(),
    acceptedAnswers: z
      .array(z.string().trim().min(1).max(500))
      .max(50)
      .optional(),
  })
  .openapi('ExerciseScoring', {
    description: 'Phase 02 data shape for later deterministic scoring rules.',
  });

const StaffCurriculumSortSchema = z
  .enum([
    'createdAt',
    'updatedAt',
    'name',
    'title',
    'order',
    'publishState',
    'status',
  ])
  .openapi('StaffCurriculumSort', {
    description: 'Allowed staff curriculum list sort field.',
    example: 'updatedAt',
  });

const LearnerCurriculumSortSchema = z
  .enum(['name', 'title', 'order', 'updatedAt'])
  .openapi('LearnerCurriculumSort', {
    description: 'Allowed learner curriculum list sort field.',
    example: 'order',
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

export const StaffLanguageDtoSchema = LanguageSchema.openapi(
  'StaffLanguageDto',
  {
    description: 'Staff-facing language DTO including editorial state.',
  },
);
export const StaffUnitDtoSchema = UnitSchema.openapi('StaffUnitDto', {
  description: 'Staff-facing unit DTO including editorial state.',
});
export const StaffLessonDtoSchema = LessonSchema.openapi('StaffLessonDto', {
  description:
    'Staff-facing lesson DTO including editorial state and full content body.',
});
export const StaffLessonSummaryDtoSchema = LessonSchema.omit({
  contentBlocks: true,
}).openapi('StaffLessonSummaryDto', {
  description: 'Staff-facing lesson list DTO that omits the full lesson body.',
});
export const StaffExerciseDtoSchema = ExerciseSchema.openapi(
  'StaffExerciseDto',
  {
    description: 'Staff-facing exercise DTO including authoring metadata.',
  },
);

export const LearnerLanguageSummaryDtoSchema = LanguageSchema.omit({
  deletedAt: true,
  description: true,
  status: true,
}).openapi('LearnerLanguageSummaryDto', {
  description: 'Learner-safe language catalog summary.',
});
export const LearnerLanguageDetailDtoSchema = LanguageSchema.omit({
  deletedAt: true,
  status: true,
}).openapi('LearnerLanguageDetailDto', {
  description: 'Learner-safe language detail DTO.',
});
export const LearnerUnitSummaryDtoSchema = UnitSchema.omit({
  deletedAt: true,
  description: true,
  publishState: true,
}).openapi('LearnerUnitSummaryDto', {
  description: 'Learner-safe unit summary for published curriculum browsing.',
});
export const LearnerUnitDetailDtoSchema = UnitSchema.omit({
  deletedAt: true,
  publishState: true,
}).openapi('LearnerUnitDetailDto', {
  description: 'Learner-safe unit detail DTO.',
});
export const LearnerLessonSummaryDtoSchema = LessonSchema.omit({
  deletedAt: true,
  contentBlocks: true,
  publishState: true,
}).openapi('LearnerLessonSummaryDto', {
  description:
    'Learner-safe lesson summary that avoids overfetching lesson content.',
});
export const LearnerLessonDetailDtoSchema = LessonSchema.omit({
  deletedAt: true,
  publishState: true,
}).openapi('LearnerLessonDetailDto', {
  description: 'Learner-safe lesson detail with structured text/media content.',
});
export const LearnerExerciseDtoSchema = ExerciseSchema.omit({
  deletedAt: true,
  publishState: true,
  scoring: true,
}).openapi('LearnerExerciseDto', {
  description: 'Learner-safe exercise definition without scoring answer keys.',
});

export const LanguageCreateRequestSchema = LanguageSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
})
  .extend({
    status: ActivationStateSchema.default('inactive'),
  })
  .openapi('LanguageCreateRequest');
export const LanguageUpdateRequestSchema =
  LanguageCreateRequestSchema.partial().openapi('LanguageUpdateRequest');
export const UnitCreateRequestSchema = UnitSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
})
  .extend({
    publishState: PublishStateSchema.default('draft'),
  })
  .openapi('UnitCreateRequest');
export const UnitUpdateRequestSchema =
  UnitCreateRequestSchema.partial().openapi('UnitUpdateRequest');
export const LessonCreateRequestSchema = LessonSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
})
  .extend({
    publishState: PublishStateSchema.default('draft'),
  })
  .openapi('LessonCreateRequest');
export const LessonUpdateRequestSchema =
  LessonCreateRequestSchema.partial().openapi('LessonUpdateRequest');
export const ExerciseCreateRequestSchema = ExerciseSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
})
  .extend({
    publishState: PublishStateSchema.default('draft'),
  })
  .openapi('ExerciseCreateRequest');
export const ExerciseUpdateRequestSchema =
  ExerciseCreateRequestSchema.partial().openapi('ExerciseUpdateRequest');

export const CurriculumListQuerySchema = PaginationQuerySchema.extend({
  languageId: ObjectIdStringSchema.optional(),
  unitId: ObjectIdStringSchema.optional(),
  lessonId: ObjectIdStringSchema.optional(),
  publishState: PublishStateSchema.optional(),
  status: ActivationStateSchema.optional(),
}).openapi('CurriculumListQuery', {
  description: 'Shared query shape for later curriculum list endpoints.',
});

export const StaffCurriculumListQuerySchema = PaginationQuerySchema.extend({
  languageId: ObjectIdStringSchema.optional(),
  unitId: ObjectIdStringSchema.optional(),
  lessonId: ObjectIdStringSchema.optional(),
  publishState: PublishStateSchema.optional(),
  status: ActivationStateSchema.optional(),
  search: z.string().trim().min(1).max(120).optional(),
  sort: StaffCurriculumSortSchema.default('updatedAt'),
  includeArchived: z.coerce.boolean().default(false),
})
  .strict()
  .openapi('StaffCurriculumListQuery', {
    description:
      'Staff curriculum query with validated filters and sort allowlist.',
  });

export const LearnerCurriculumListQuerySchema = PaginationQuerySchema.extend({
  languageId: ObjectIdStringSchema.optional(),
  unitId: ObjectIdStringSchema.optional(),
  lessonId: ObjectIdStringSchema.optional(),
  search: z.string().trim().min(1).max(120).optional(),
  sort: LearnerCurriculumSortSchema.default('order'),
})
  .strict()
  .openapi('LearnerCurriculumListQuery', {
    description:
      'Learner curriculum query that omits editorial visibility controls.',
  });

export const LearnerLanguageListQuerySchema = PaginationQuerySchema.extend({
  search: z.string().trim().min(1).max(120).optional(),
  sort: z.enum(['name', 'updatedAt']).default('name'),
  order: z.enum(['asc', 'desc']).default('asc'),
})
  .strict()
  .openapi('LearnerLanguageListQuery', {
    description: 'Learner language query with language-safe sort defaults.',
  });

export const PublishStateTransitionRequestSchema = z
  .object({
    targetState: PublishStateSchema,
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .openapi('PublishStateTransitionRequest', {
    description:
      'Request body for publish, unpublish, and archive transitions.',
  });

export const CurriculumReorderItemSchema = z
  .object({
    id: ObjectIdStringSchema,
    order: z.number().int().nonnegative().max(10_000),
  })
  .openapi('CurriculumReorderItem', {
    description: 'Single curriculum resource order update.',
  });

export const CurriculumReorderRequestSchema = z
  .object({
    items: z
      .array(CurriculumReorderItemSchema)
      .min(1)
      .max(500)
      .superRefine((items, context) => {
        const ids = new Set<string>();
        const orders = new Set<number>();

        items.forEach((item, index) => {
          if (ids.has(item.id)) {
            context.addIssue({
              code: z.ZodIssueCode.custom,
              message: 'Duplicate resource id in reorder payload.',
              path: [index, 'id'],
            });
          }
          if (orders.has(item.order)) {
            context.addIssue({
              code: z.ZodIssueCode.custom,
              message: 'Duplicate order in reorder payload.',
              path: [index, 'order'],
            });
          }

          ids.add(item.id);
          orders.add(item.order);
        });
      }),
  })
  .openapi('CurriculumReorderRequest', {
    description:
      'Request body for duplicate-free curriculum reorder operations.',
  });

export const StaffLanguageListEnvelopeSchema = createSuccessEnvelopeSchema(
  createPaginatedListSchema(StaffLanguageDtoSchema),
).openapi('StaffLanguageListEnvelope');
export const StaffLanguageEnvelopeSchema = createSuccessEnvelopeSchema(
  StaffLanguageDtoSchema,
).openapi('StaffLanguageEnvelope');
export const StaffUnitListEnvelopeSchema = createSuccessEnvelopeSchema(
  createPaginatedListSchema(StaffUnitDtoSchema),
).openapi('StaffUnitListEnvelope');
export const StaffUnitEnvelopeSchema =
  createSuccessEnvelopeSchema(StaffUnitDtoSchema).openapi('StaffUnitEnvelope');
export const StaffUnitReorderResponseSchema = z
  .object({
    items: z.array(StaffUnitDtoSchema),
  })
  .openapi('StaffUnitReorderResponse');
export const StaffUnitReorderEnvelopeSchema = createSuccessEnvelopeSchema(
  StaffUnitReorderResponseSchema,
).openapi('StaffUnitReorderEnvelope');
export const StaffLessonListEnvelopeSchema = createSuccessEnvelopeSchema(
  createPaginatedListSchema(StaffLessonSummaryDtoSchema),
).openapi('StaffLessonListEnvelope');
export const StaffLessonEnvelopeSchema = createSuccessEnvelopeSchema(
  StaffLessonDtoSchema,
).openapi('StaffLessonEnvelope');
export const StaffLessonReorderResponseSchema = z
  .object({
    items: z.array(StaffLessonSummaryDtoSchema),
  })
  .openapi('StaffLessonReorderResponse');
export const StaffLessonReorderEnvelopeSchema = createSuccessEnvelopeSchema(
  StaffLessonReorderResponseSchema,
).openapi('StaffLessonReorderEnvelope');
export const StaffExerciseListEnvelopeSchema = createSuccessEnvelopeSchema(
  createPaginatedListSchema(StaffExerciseDtoSchema),
).openapi('StaffExerciseListEnvelope');
export const StaffExerciseEnvelopeSchema = createSuccessEnvelopeSchema(
  StaffExerciseDtoSchema,
).openapi('StaffExerciseEnvelope');
export const StaffExerciseReorderResponseSchema = z
  .object({
    items: z.array(StaffExerciseDtoSchema),
  })
  .openapi('StaffExerciseReorderResponse');
export const StaffExerciseReorderEnvelopeSchema = createSuccessEnvelopeSchema(
  StaffExerciseReorderResponseSchema,
).openapi('StaffExerciseReorderEnvelope');

export const LearnerLanguageListEnvelopeSchema = createSuccessEnvelopeSchema(
  createPaginatedListSchema(LearnerLanguageSummaryDtoSchema),
).openapi('LearnerLanguageListEnvelope');
export const LearnerLanguageEnvelopeSchema = createSuccessEnvelopeSchema(
  LearnerLanguageDetailDtoSchema,
).openapi('LearnerLanguageEnvelope');
export const LearnerUnitListEnvelopeSchema = createSuccessEnvelopeSchema(
  createPaginatedListSchema(LearnerUnitSummaryDtoSchema),
).openapi('LearnerUnitListEnvelope');
export const LearnerUnitEnvelopeSchema = createSuccessEnvelopeSchema(
  LearnerUnitDetailDtoSchema,
).openapi('LearnerUnitEnvelope');
export const LearnerLessonListEnvelopeSchema = createSuccessEnvelopeSchema(
  createPaginatedListSchema(LearnerLessonSummaryDtoSchema),
).openapi('LearnerLessonListEnvelope');
export const LearnerLessonEnvelopeSchema = createSuccessEnvelopeSchema(
  LearnerLessonDetailDtoSchema,
).openapi('LearnerLessonEnvelope');
export const LearnerExerciseListEnvelopeSchema = createSuccessEnvelopeSchema(
  createPaginatedListSchema(LearnerExerciseDtoSchema),
).openapi('LearnerExerciseListEnvelope');

export const LanguageEnvelopeSchema =
  createSuccessEnvelopeSchema(LanguageSchema).openapi('LanguageEnvelope');
export const LanguageListEnvelopeSchema = createPaginatedSuccessEnvelopeSchema(
  LanguageSchema,
).openapi('LanguageListEnvelope');
export const UnitEnvelopeSchema =
  createSuccessEnvelopeSchema(UnitSchema).openapi('UnitEnvelope');
export const UnitListEnvelopeSchema =
  createPaginatedSuccessEnvelopeSchema(UnitSchema).openapi('UnitListEnvelope');
export const LessonEnvelopeSchema =
  createSuccessEnvelopeSchema(LessonSchema).openapi('LessonEnvelope');
export const LessonListEnvelopeSchema =
  createPaginatedSuccessEnvelopeSchema(LessonSchema).openapi(
    'LessonListEnvelope',
  );
export const ExerciseEnvelopeSchema =
  createSuccessEnvelopeSchema(ExerciseSchema).openapi('ExerciseEnvelope');
export const ExerciseListEnvelopeSchema = createPaginatedSuccessEnvelopeSchema(
  ExerciseSchema,
).openapi('ExerciseListEnvelope');

export type Language = z.infer<typeof LanguageSchema>;
export type Unit = z.infer<typeof UnitSchema>;
export type Lesson = z.infer<typeof LessonSchema>;
export type Exercise = z.infer<typeof ExerciseSchema>;
export type LanguageCreateRequest = z.infer<typeof LanguageCreateRequestSchema>;
export type LanguageUpdateRequest = z.infer<typeof LanguageUpdateRequestSchema>;
export type UnitCreateRequest = z.infer<typeof UnitCreateRequestSchema>;
export type UnitUpdateRequest = z.infer<typeof UnitUpdateRequestSchema>;
export type LessonCreateRequest = z.infer<typeof LessonCreateRequestSchema>;
export type LessonUpdateRequest = z.infer<typeof LessonUpdateRequestSchema>;
export type ExerciseCreateRequest = z.infer<typeof ExerciseCreateRequestSchema>;
export type ExerciseUpdateRequest = z.infer<typeof ExerciseUpdateRequestSchema>;
export type StaffLanguageDto = z.infer<typeof StaffLanguageDtoSchema>;
export type StaffUnitDto = z.infer<typeof StaffUnitDtoSchema>;
export type StaffUnitReorderResponse = z.infer<
  typeof StaffUnitReorderResponseSchema
>;
export type StaffLessonDto = z.infer<typeof StaffLessonDtoSchema>;
export type StaffLessonSummaryDto = z.infer<typeof StaffLessonSummaryDtoSchema>;
export type StaffLessonReorderResponse = z.infer<
  typeof StaffLessonReorderResponseSchema
>;
export type StaffExerciseDto = z.infer<typeof StaffExerciseDtoSchema>;
export type StaffExerciseReorderResponse = z.infer<
  typeof StaffExerciseReorderResponseSchema
>;
export type LearnerLanguageSummaryDto = z.infer<
  typeof LearnerLanguageSummaryDtoSchema
>;
export type LearnerLanguageDetailDto = z.infer<
  typeof LearnerLanguageDetailDtoSchema
>;
export type LearnerUnitSummaryDto = z.infer<typeof LearnerUnitSummaryDtoSchema>;
export type LearnerUnitDetailDto = z.infer<typeof LearnerUnitDetailDtoSchema>;
export type LearnerLessonSummaryDto = z.infer<
  typeof LearnerLessonSummaryDtoSchema
>;
export type LearnerLessonDetailDto = z.infer<
  typeof LearnerLessonDetailDtoSchema
>;
export type LearnerExerciseDto = z.infer<typeof LearnerExerciseDtoSchema>;
export type CurriculumListQuery = z.infer<typeof CurriculumListQuerySchema>;
export type StaffCurriculumListQuery = z.infer<
  typeof StaffCurriculumListQuerySchema
>;
export type LearnerCurriculumListQuery = z.infer<
  typeof LearnerCurriculumListQuerySchema
>;
export type LearnerLanguageListQuery = z.infer<
  typeof LearnerLanguageListQuerySchema
>;
export type PublishStateTransitionRequest = z.infer<
  typeof PublishStateTransitionRequestSchema
>;
export type CurriculumReorderRequest = z.infer<
  typeof CurriculumReorderRequestSchema
>;
