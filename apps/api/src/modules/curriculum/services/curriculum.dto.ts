import type {
  ExerciseType,
  LearnerExerciseDto,
  LearnerLanguageDetailDto,
  LearnerLanguageSummaryDto,
  LearnerLessonDetailDto,
  LearnerLessonSummaryDto,
  LearnerUnitDetailDto,
  LearnerUnitSummaryDto,
  MediaReference,
  PublishState,
  StaffCurriculumListQuery,
  StaffExerciseDto,
  StaffLanguageDto,
  StaffLessonDto,
  StaffLessonSummaryDto,
  StaffUnitDto,
  LearnerCurriculumListQuery,
} from '@lingo/contracts';

type IdLike = { toString(): string } | string;
type DateLike = Date | string;

type MediaReferenceSource = MediaReference | null | undefined;

type ProficiencyLevelSource = {
  code: string;
  label: string;
  order: number;
  description?: string | null;
};

type LanguageSource = {
  _id?: IdLike;
  id?: string;
  name: string;
  slug: string;
  nativeName?: string | null;
  summary?: string | null;
  description?: string | null;
  script: string;
  proficiencyLevels: ProficiencyLevelSource[];
  status: 'active' | 'inactive';
  primaryMedia?: MediaReferenceSource;
  deletedAt?: DateLike | null;
  createdAt: DateLike;
  updatedAt: DateLike;
};

type UnitSource = {
  _id?: IdLike;
  id?: string;
  languageId: IdLike;
  title: string;
  slug: string;
  summary?: string | null;
  description?: string | null;
  order: number;
  publishState: PublishState;
  primaryMedia?: MediaReferenceSource;
  deletedAt?: DateLike | null;
  createdAt: DateLike;
  updatedAt: DateLike;
};

type LessonContentBlockSource = {
  type: 'text' | 'example' | 'media';
  heading?: string | null;
  body?: string | null;
  media?: MediaReferenceSource;
};

type LessonSource = {
  _id?: IdLike;
  id?: string;
  languageId: IdLike;
  unitId: IdLike;
  title: string;
  slug: string;
  summary?: string | null;
  contentBlocks?: LessonContentBlockSource[] | null;
  order: number;
  publishState: PublishState;
  estimatedDurationMinutes?: number | null;
  primaryMedia?: MediaReferenceSource;
  deletedAt?: DateLike | null;
  createdAt: DateLike;
  updatedAt: DateLike;
};

type ExerciseSource = {
  _id?: IdLike;
  id?: string;
  lessonId: IdLike;
  type: ExerciseType;
  order: number;
  publishState: PublishState;
  prompt: {
    text: string;
    media?: MediaReferenceSource;
  };
  options?: Array<{
    id: string;
    label: string;
    media?: MediaReferenceSource;
  }> | null;
  scoring?: {
    maxScore?: number;
    correctOptionIds?: string[];
    acceptedAnswers?: string[];
  } | null;
  explanation?: string | null;
  deletedAt?: DateLike | null;
  createdAt: DateLike;
  updatedAt: DateLike;
};

export const staffCurriculumSortFields = [
  'createdAt',
  'updatedAt',
  'name',
  'title',
  'order',
  'publishState',
  'status',
] as const;
export const learnerCurriculumSortFields = ['name', 'title', 'order', 'updatedAt'] as const;

function idToString(value: IdLike | undefined) {
  return String(value);
}

function dateToIsoString(value: DateLike) {
  return value instanceof Date ? value.toISOString() : value;
}

function nullableDateToIsoString(value: DateLike | null | undefined) {
  return value ? dateToIsoString(value) : undefined;
}

function optionalString(value: string | null | undefined) {
  return value ?? undefined;
}

function optionalNumber(value: number | null | undefined) {
  return value ?? undefined;
}

function optionalMedia(value: MediaReferenceSource) {
  return value ?? undefined;
}

function getResourceMetadata(resource: {
  _id?: IdLike;
  id?: string;
  deletedAt?: DateLike | null;
  createdAt: DateLike;
  updatedAt: DateLike;
}) {
  return {
    id: resource.id ?? idToString(resource._id),
    createdAt: dateToIsoString(resource.createdAt),
    updatedAt: dateToIsoString(resource.updatedAt),
    deletedAt: nullableDateToIsoString(resource.deletedAt),
  };
}

function mapProficiencyLevels(levels: ProficiencyLevelSource[]) {
  return levels.map((level) => ({
    code: level.code,
    label: level.label,
    order: level.order,
    description: optionalString(level.description),
  }));
}

function mapContentBlocks(blocks: LessonContentBlockSource[] | null | undefined) {
  return (blocks ?? []).map((block) => ({
    type: block.type,
    heading: optionalString(block.heading),
    body: optionalString(block.body),
    media: optionalMedia(block.media),
  }));
}

function mapPrompt(prompt: ExerciseSource['prompt']) {
  return {
    text: prompt.text,
    media: optionalMedia(prompt.media),
  };
}

function mapOptions(options: ExerciseSource['options']) {
  return (options ?? []).map((option) => ({
    id: option.id,
    label: option.label,
    media: optionalMedia(option.media),
  }));
}

function mapScoring(scoring: ExerciseSource['scoring']) {
  if (!scoring) {
    return undefined;
  }

  return {
    maxScore: scoring.maxScore ?? 1,
    correctOptionIds: scoring.correctOptionIds,
    acceptedAnswers: scoring.acceptedAnswers,
  };
}

export function toStaffLanguageDto(language: LanguageSource): StaffLanguageDto {
  return {
    ...getResourceMetadata(language),
    name: language.name,
    slug: language.slug,
    nativeName: optionalString(language.nativeName),
    summary: optionalString(language.summary),
    description: optionalString(language.description),
    script: language.script,
    proficiencyLevels: mapProficiencyLevels(language.proficiencyLevels),
    status: language.status,
    primaryMedia: optionalMedia(language.primaryMedia),
  };
}

export function toLearnerLanguageSummaryDto(
  language: LanguageSource,
): LearnerLanguageSummaryDto {
  const dto = toStaffLanguageDto(language);

  return {
    id: dto.id,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
    name: dto.name,
    slug: dto.slug,
    nativeName: dto.nativeName,
    summary: dto.summary,
    script: dto.script,
    proficiencyLevels: dto.proficiencyLevels,
    primaryMedia: dto.primaryMedia,
  };
}

export function toLearnerLanguageDetailDto(language: LanguageSource): LearnerLanguageDetailDto {
  const dto = toStaffLanguageDto(language);

  return {
    ...toLearnerLanguageSummaryDto(language),
    description: dto.description,
  };
}

export function toStaffUnitDto(unit: UnitSource): StaffUnitDto {
  return {
    ...getResourceMetadata(unit),
    languageId: idToString(unit.languageId),
    title: unit.title,
    slug: unit.slug,
    summary: optionalString(unit.summary),
    description: optionalString(unit.description),
    order: unit.order,
    publishState: unit.publishState,
    primaryMedia: optionalMedia(unit.primaryMedia),
  };
}

export function toLearnerUnitSummaryDto(unit: UnitSource): LearnerUnitSummaryDto {
  const dto = toStaffUnitDto(unit);

  return {
    id: dto.id,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
    languageId: dto.languageId,
    title: dto.title,
    slug: dto.slug,
    summary: dto.summary,
    order: dto.order,
    primaryMedia: dto.primaryMedia,
  };
}

export function toLearnerUnitDetailDto(unit: UnitSource): LearnerUnitDetailDto {
  const dto = toStaffUnitDto(unit);

  return {
    ...toLearnerUnitSummaryDto(unit),
    description: dto.description,
  };
}

export function toStaffLessonDto(lesson: LessonSource): StaffLessonDto {
  return {
    ...getResourceMetadata(lesson),
    languageId: idToString(lesson.languageId),
    unitId: idToString(lesson.unitId),
    title: lesson.title,
    slug: lesson.slug,
    summary: optionalString(lesson.summary),
    contentBlocks: mapContentBlocks(lesson.contentBlocks),
    order: lesson.order,
    publishState: lesson.publishState,
    estimatedDurationMinutes: optionalNumber(lesson.estimatedDurationMinutes),
    primaryMedia: optionalMedia(lesson.primaryMedia),
  };
}

export function toStaffLessonSummaryDto(lesson: LessonSource): StaffLessonSummaryDto {
  const dto = toStaffLessonDto(lesson);

  return {
    id: dto.id,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
    deletedAt: dto.deletedAt,
    languageId: dto.languageId,
    unitId: dto.unitId,
    title: dto.title,
    slug: dto.slug,
    summary: dto.summary,
    order: dto.order,
    publishState: dto.publishState,
    estimatedDurationMinutes: dto.estimatedDurationMinutes,
    primaryMedia: dto.primaryMedia,
  };
}

export function toLearnerLessonSummaryDto(lesson: LessonSource): LearnerLessonSummaryDto {
  const dto = toStaffLessonDto(lesson);

  return {
    id: dto.id,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
    languageId: dto.languageId,
    unitId: dto.unitId,
    title: dto.title,
    slug: dto.slug,
    summary: dto.summary,
    order: dto.order,
    estimatedDurationMinutes: dto.estimatedDurationMinutes,
    primaryMedia: dto.primaryMedia,
  };
}

export function toLearnerLessonDetailDto(lesson: LessonSource): LearnerLessonDetailDto {
  const dto = toStaffLessonDto(lesson);

  return {
    ...toLearnerLessonSummaryDto(lesson),
    contentBlocks: dto.contentBlocks,
  };
}

export function toStaffExerciseDto(exercise: ExerciseSource): StaffExerciseDto {
  return {
    ...getResourceMetadata(exercise),
    lessonId: idToString(exercise.lessonId),
    type: exercise.type,
    order: exercise.order,
    publishState: exercise.publishState,
    prompt: mapPrompt(exercise.prompt),
    options: mapOptions(exercise.options),
    scoring: mapScoring(exercise.scoring),
    explanation: optionalString(exercise.explanation),
  };
}

export function toLearnerExerciseDto(exercise: ExerciseSource): LearnerExerciseDto {
  const dto = toStaffExerciseDto(exercise);

  return {
    id: dto.id,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
    lessonId: dto.lessonId,
    type: dto.type,
    order: dto.order,
    prompt: dto.prompt,
    options: dto.options,
    explanation: dto.explanation,
  };
}

export function getLearnerLanguageVisibilityFilter() {
  return {
    status: 'active',
    deletedAt: null,
  } as const;
}

export function getLearnerPublishableVisibilityFilter() {
  return {
    publishState: 'published',
    deletedAt: null,
  } as const;
}

export function buildStaffCurriculumSort(query: Pick<StaffCurriculumListQuery, 'order' | 'sort'>) {
  return {
    [query.sort]: query.order === 'asc' ? 1 : -1,
    _id: query.order === 'asc' ? 1 : -1,
  } as const;
}

export function buildLearnerCurriculumSort(
  query: Pick<LearnerCurriculumListQuery, 'order' | 'sort'>,
) {
  return {
    [query.sort]: query.order === 'asc' ? 1 : -1,
    _id: query.order === 'asc' ? 1 : -1,
  } as const;
}
