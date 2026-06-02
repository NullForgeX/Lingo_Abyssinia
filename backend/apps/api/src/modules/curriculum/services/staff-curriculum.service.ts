import type {
  CurriculumReorderRequest,
  ExerciseCreateRequest,
  ExerciseUpdateRequest,
  LanguageCreateRequest,
  LanguageUpdateRequest,
  LessonCreateRequest,
  LessonUpdateRequest,
  StaffCurriculumListQuery,
  UnitCreateRequest,
  UnitUpdateRequest,
} from '@lingo/contracts';
import { AuditLogModel, ExerciseModel, LanguageModel, LessonModel, UnitModel } from '@lingo/database';

import { AppError } from '../../../lib/http/app-error.js';
import {
  buildStaffCurriculumSort,
  toStaffLanguageDto,
  toStaffExerciseDto,
  toStaffLessonDto,
  toStaffLessonSummaryDto,
  toStaffUnitDto,
} from './curriculum.dto.js';

type StaffRequestMetadata = {
  requestId: string;
};

type CurriculumTargetType = 'language' | 'unit' | 'lesson' | 'exercise';

const languageSearchFields = ['name', 'nativeName', 'slug', 'summary', 'description'] as const;
const unitSearchFields = ['title', 'slug', 'summary', 'description'] as const;
const lessonSearchFields = ['title', 'slug', 'summary'] as const;
const exerciseSearchFields = ['prompt.text', 'explanation'] as const;

async function writeCurriculumAuditLog(input: {
  action: string;
  actorUserId: string;
  targetType: CurriculumTargetType;
  targetId: string;
  metadata: StaffRequestMetadata & Record<string, unknown>;
}) {
  await AuditLogModel.create({
    action: input.action,
    actorUserId: input.actorUserId,
    targetType: input.targetType,
    targetId: input.targetId,
    metadata: input.metadata,
  });
}

function createNotFoundError(resourceName: string) {
  return new AppError(`${resourceName} was not found.`, {
    code: 'not_found',
    statusCode: 404,
  });
}

function createConflictError(message: string) {
  return new AppError(message, {
    code: 'conflict',
    statusCode: 409,
  });
}

function createValidationError(message: string) {
  return new AppError(message, {
    code: 'validation_error',
    statusCode: 400,
  });
}

function buildSearchFilter(search: string | undefined, fields: readonly string[]) {
  if (!search) {
    return {};
  }

  const pattern = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  return {
    $or: fields.map((field) => ({
      [field]: { $regex: pattern, $options: 'i' },
    })),
  };
}

function getPagination(query: StaffCurriculumListQuery) {
  return {
    limit: query.pageSize,
    skip: (query.page - 1) * query.pageSize,
  };
}

function createPaginatedResult<TItem>(items: TItem[], totalItems: number, query: StaffCurriculumListQuery) {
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

async function assertLanguageExists(languageId: string) {
  const language = await LanguageModel.findOne({
    _id: languageId,
    deletedAt: null,
  }).lean();

  if (!language) {
    throw createValidationError('Language is not available.');
  }

  return language;
}

async function assertUnitExists(unitId: string) {
  const unit = await UnitModel.findOne({
    _id: unitId,
    deletedAt: null,
  }).lean();

  if (!unit) {
    throw createValidationError('Unit is not available.');
  }

  return unit;
}

async function assertUniqueLanguageSlug(slug: string, excludeId?: string) {
  const existingLanguage = await LanguageModel.findOne({
    slug,
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  }).lean();

  if (existingLanguage) {
    throw createConflictError('A language with this slug already exists.');
  }
}

async function assertUniqueUnitSlug(languageId: string, slug: string, excludeId?: string) {
  const existingUnit = await UnitModel.findOne({
    languageId,
    slug,
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  }).lean();

  if (existingUnit) {
    throw createConflictError('A unit with this slug already exists for this language.');
  }
}

async function assertUniqueLessonSlug(unitId: string, slug: string, excludeId?: string) {
  const existingLesson = await LessonModel.findOne({
    unitId,
    slug,
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  }).lean();

  if (existingLesson) {
    throw createConflictError('A lesson with this slug already exists for this unit.');
  }
}

export async function listStaffLanguages(query: StaffCurriculumListQuery) {
  const { limit, skip } = getPagination(query);
  const filter = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.includeArchived ? {} : { deletedAt: null }),
    ...buildSearchFilter(query.search, languageSearchFields),
  };
  const [items, totalItems] = await Promise.all([
    LanguageModel.find(filter)
      .sort(buildStaffCurriculumSort(query))
      .skip(skip)
      .limit(limit)
      .lean(),
    LanguageModel.countDocuments(filter),
  ]);

  return createPaginatedResult(items.map(toStaffLanguageDto), totalItems, query);
}

export async function getStaffLanguage(languageId: string) {
  const language = await LanguageModel.findById(languageId).lean();

  if (!language) {
    throw createNotFoundError('Language');
  }

  return toStaffLanguageDto(language);
}

export async function createStaffLanguage(
  actorUserId: string,
  input: LanguageCreateRequest,
  metadata: StaffRequestMetadata,
) {
  await assertUniqueLanguageSlug(input.slug);

  const language = await LanguageModel.create({
    ...input,
    nativeName: input.nativeName ?? null,
    summary: input.summary ?? null,
    description: input.description ?? null,
    primaryMedia: input.primaryMedia ?? null,
  });

  await writeCurriculumAuditLog({
    action: 'content.language.created',
    actorUserId,
    targetType: 'language',
    targetId: String(language._id),
    metadata: {
      requestId: metadata.requestId,
      status: language.status,
    },
  });

  return toStaffLanguageDto(language);
}

export async function updateStaffLanguage(
  actorUserId: string,
  languageId: string,
  input: LanguageUpdateRequest,
  metadata: StaffRequestMetadata,
) {
  if (input.slug) {
    await assertUniqueLanguageSlug(input.slug, languageId);
  }

  const language = await LanguageModel.findByIdAndUpdate(
    languageId,
    {
      $set: input,
    },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!language) {
    throw createNotFoundError('Language');
  }

  await writeCurriculumAuditLog({
    action: 'content.language.updated',
    actorUserId,
    targetType: 'language',
    targetId: languageId,
    metadata: {
      requestId: metadata.requestId,
      updatedFields: Object.keys(input),
    },
  });

  return toStaffLanguageDto(language);
}

export async function setStaffLanguageStatus(
  actorUserId: string,
  languageId: string,
  status: 'active' | 'inactive',
  metadata: StaffRequestMetadata,
) {
  const language = await LanguageModel.findByIdAndUpdate(
    languageId,
    {
      $set: {
        status,
        ...(status === 'active' ? { deletedAt: null } : {}),
      },
    },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!language) {
    throw createNotFoundError('Language');
  }

  await writeCurriculumAuditLog({
    action: status === 'active' ? 'content.language.published' : 'content.language.unpublished',
    actorUserId,
    targetType: 'language',
    targetId: languageId,
    metadata: {
      requestId: metadata.requestId,
      status,
    },
  });

  return toStaffLanguageDto(language);
}

export async function archiveStaffLanguage(
  actorUserId: string,
  languageId: string,
  metadata: StaffRequestMetadata,
) {
  const language = await LanguageModel.findByIdAndUpdate(
    languageId,
    {
      $set: {
        status: 'inactive',
        deletedAt: new Date(),
      },
    },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!language) {
    throw createNotFoundError('Language');
  }

  await writeCurriculumAuditLog({
    action: 'content.language.archived',
    actorUserId,
    targetType: 'language',
    targetId: languageId,
    metadata: {
      requestId: metadata.requestId,
    },
  });

  return toStaffLanguageDto(language);
}

export async function listStaffUnits(query: StaffCurriculumListQuery) {
  const { limit, skip } = getPagination(query);
  const filter = {
    ...(query.languageId ? { languageId: query.languageId } : {}),
    ...(query.publishState ? { publishState: query.publishState } : {}),
    ...(query.includeArchived ? {} : { deletedAt: null }),
    ...buildSearchFilter(query.search, unitSearchFields),
  };
  const [items, totalItems] = await Promise.all([
    UnitModel.find(filter)
      .sort(buildStaffCurriculumSort(query))
      .skip(skip)
      .limit(limit)
      .lean(),
    UnitModel.countDocuments(filter),
  ]);

  return createPaginatedResult(items.map(toStaffUnitDto), totalItems, query);
}

export async function getStaffUnit(unitId: string) {
  const unit = await UnitModel.findById(unitId).lean();

  if (!unit) {
    throw createNotFoundError('Unit');
  }

  return toStaffUnitDto(unit);
}

export async function createStaffUnit(
  actorUserId: string,
  input: UnitCreateRequest,
  metadata: StaffRequestMetadata,
) {
  await assertLanguageExists(input.languageId);
  await assertUniqueUnitSlug(input.languageId, input.slug);

  const unit = await UnitModel.create({
    ...input,
    summary: input.summary ?? null,
    description: input.description ?? null,
    primaryMedia: input.primaryMedia ?? null,
  });

  await writeCurriculumAuditLog({
    action: 'content.unit.created',
    actorUserId,
    targetType: 'unit',
    targetId: String(unit._id),
    metadata: {
      requestId: metadata.requestId,
      languageId: input.languageId,
      publishState: unit.publishState,
    },
  });

  return toStaffUnitDto(unit);
}

export async function updateStaffUnit(
  actorUserId: string,
  unitId: string,
  input: UnitUpdateRequest,
  metadata: StaffRequestMetadata,
) {
  const currentUnit = await UnitModel.findById(unitId).lean();

  if (!currentUnit) {
    throw createNotFoundError('Unit');
  }

  const nextLanguageId = input.languageId ?? String(currentUnit.languageId);
  const nextSlug = input.slug ?? currentUnit.slug;

  await assertLanguageExists(nextLanguageId);
  if (input.slug || input.languageId) {
    await assertUniqueUnitSlug(nextLanguageId, nextSlug, unitId);
  }

  const unit = await UnitModel.findByIdAndUpdate(
    unitId,
    {
      $set: input,
    },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!unit) {
    throw createNotFoundError('Unit');
  }

  await writeCurriculumAuditLog({
    action: 'content.unit.updated',
    actorUserId,
    targetType: 'unit',
    targetId: unitId,
    metadata: {
      requestId: metadata.requestId,
      updatedFields: Object.keys(input),
    },
  });

  return toStaffUnitDto(unit);
}

export async function setStaffUnitPublishState(
  actorUserId: string,
  unitId: string,
  publishState: 'draft' | 'published',
  metadata: StaffRequestMetadata,
) {
  const unit = await UnitModel.findById(unitId).lean();

  if (!unit) {
    throw createNotFoundError('Unit');
  }

  const language = await assertLanguageExists(String(unit.languageId));

  if (publishState === 'published' && language.status !== 'active') {
    throw createValidationError('Cannot publish a unit under an inactive language.');
  }

  const updatedUnit = await UnitModel.findByIdAndUpdate(
    unitId,
    { $set: { publishState, deletedAt: null } },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!updatedUnit) {
    throw createNotFoundError('Unit');
  }

  await writeCurriculumAuditLog({
    action: publishState === 'published' ? 'content.unit.published' : 'content.unit.unpublished',
    actorUserId,
    targetType: 'unit',
    targetId: unitId,
    metadata: {
      requestId: metadata.requestId,
      publishState,
    },
  });

  return toStaffUnitDto(updatedUnit);
}

export async function archiveStaffUnit(
  actorUserId: string,
  unitId: string,
  metadata: StaffRequestMetadata,
) {
  const unit = await UnitModel.findByIdAndUpdate(
    unitId,
    {
      $set: {
        publishState: 'archived',
        deletedAt: new Date(),
      },
    },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!unit) {
    throw createNotFoundError('Unit');
  }

  await writeCurriculumAuditLog({
    action: 'content.unit.archived',
    actorUserId,
    targetType: 'unit',
    targetId: unitId,
    metadata: {
      requestId: metadata.requestId,
    },
  });

  return toStaffUnitDto(unit);
}

export async function reorderStaffLanguageUnits(
  actorUserId: string,
  languageId: string,
  input: CurriculumReorderRequest,
  metadata: StaffRequestMetadata,
) {
  await assertLanguageExists(languageId);

  const ids = input.items.map((item) => item.id);
  const units = await UnitModel.find({
    _id: { $in: ids },
    languageId,
    deletedAt: null,
  }).lean();

  if (units.length !== ids.length) {
    throw createValidationError('All reordered units must belong to the target language.');
  }

  await UnitModel.bulkWrite(
    input.items.map((item) => ({
      updateOne: {
        filter: { _id: item.id, languageId },
        update: { $set: { order: item.order } },
      },
    })),
  );

  await writeCurriculumAuditLog({
    action: 'content.units.reordered',
    actorUserId,
    targetType: 'language',
    targetId: languageId,
    metadata: {
      requestId: metadata.requestId,
      unitCount: input.items.length,
    },
  });

  const reorderedUnits = await UnitModel.find({
    _id: { $in: ids },
    languageId,
  })
    .sort({ order: 1, _id: 1 })
    .lean();

  return {
    items: reorderedUnits.map(toStaffUnitDto),
  };
}

export async function listStaffLessons(query: StaffCurriculumListQuery) {
  const { limit, skip } = getPagination(query);
  const filter = {
    ...(query.languageId ? { languageId: query.languageId } : {}),
    ...(query.unitId ? { unitId: query.unitId } : {}),
    ...(query.publishState ? { publishState: query.publishState } : {}),
    ...(query.includeArchived ? {} : { deletedAt: null }),
    ...buildSearchFilter(query.search, lessonSearchFields),
  };
  const [items, totalItems] = await Promise.all([
    LessonModel.find(filter)
      .sort(buildStaffCurriculumSort(query))
      .skip(skip)
      .limit(limit)
      .lean(),
    LessonModel.countDocuments(filter),
  ]);

  return createPaginatedResult(items.map(toStaffLessonSummaryDto), totalItems, query);
}

export async function getStaffLesson(lessonId: string) {
  const lesson = await LessonModel.findById(lessonId).lean();

  if (!lesson) {
    throw createNotFoundError('Lesson');
  }

  return toStaffLessonDto(lesson);
}

async function assertLessonParent(input: { unitId: string; languageId: string }) {
  const unit = await assertUnitExists(input.unitId);

  if (String(unit.languageId) !== input.languageId) {
    throw createValidationError('Lesson language must match the selected unit.');
  }

  return unit;
}

async function assertPublishableLessonParent(input: { unitId: string; languageId: string }) {
  const unit = await assertLessonParent(input);
  const language = await assertLanguageExists(input.languageId);

  if (language.status !== 'active') {
    throw createValidationError('Cannot publish a lesson under an inactive language.');
  }
  if (unit.publishState !== 'published') {
    throw createValidationError('Cannot publish a lesson under an unpublished unit.');
  }
}

export async function createStaffLesson(
  actorUserId: string,
  input: LessonCreateRequest,
  metadata: StaffRequestMetadata,
) {
  await assertLessonParent({
    languageId: input.languageId,
    unitId: input.unitId,
  });
  if (input.publishState === 'published') {
    await assertPublishableLessonParent({
      languageId: input.languageId,
      unitId: input.unitId,
    });
  }
  await assertUniqueLessonSlug(input.unitId, input.slug);

  const lesson = await LessonModel.create({
    ...input,
    summary: input.summary ?? null,
    contentBlocks: input.contentBlocks ?? [],
    estimatedDurationMinutes: input.estimatedDurationMinutes ?? null,
    primaryMedia: input.primaryMedia ?? null,
  });

  await writeCurriculumAuditLog({
    action: 'content.lesson.created',
    actorUserId,
    targetType: 'lesson',
    targetId: String(lesson._id),
    metadata: {
      requestId: metadata.requestId,
      unitId: input.unitId,
      languageId: input.languageId,
      publishState: lesson.publishState,
    },
  });

  return toStaffLessonDto(lesson);
}

export async function updateStaffLesson(
  actorUserId: string,
  lessonId: string,
  input: LessonUpdateRequest,
  metadata: StaffRequestMetadata,
) {
  const currentLesson = await LessonModel.findById(lessonId).lean();

  if (!currentLesson) {
    throw createNotFoundError('Lesson');
  }

  const nextLanguageId = input.languageId ?? String(currentLesson.languageId);
  const nextUnitId = input.unitId ?? String(currentLesson.unitId);
  const nextSlug = input.slug ?? currentLesson.slug;

  await assertLessonParent({
    languageId: nextLanguageId,
    unitId: nextUnitId,
  });
  if (input.publishState === 'published') {
    await assertPublishableLessonParent({
      languageId: nextLanguageId,
      unitId: nextUnitId,
    });
  }
  if (input.slug || input.unitId) {
    await assertUniqueLessonSlug(nextUnitId, nextSlug, lessonId);
  }

  const lesson = await LessonModel.findByIdAndUpdate(
    lessonId,
    {
      $set: input,
    },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!lesson) {
    throw createNotFoundError('Lesson');
  }

  await writeCurriculumAuditLog({
    action: 'content.lesson.updated',
    actorUserId,
    targetType: 'lesson',
    targetId: lessonId,
    metadata: {
      requestId: metadata.requestId,
      updatedFields: Object.keys(input),
    },
  });

  return toStaffLessonDto(lesson);
}

export async function setStaffLessonPublishState(
  actorUserId: string,
  lessonId: string,
  publishState: 'draft' | 'published',
  metadata: StaffRequestMetadata,
) {
  const lesson = await LessonModel.findById(lessonId).lean();

  if (!lesson) {
    throw createNotFoundError('Lesson');
  }

  const unit = await assertUnitExists(String(lesson.unitId));
  const language = await assertLanguageExists(String(lesson.languageId));

  if (String(unit.languageId) !== String(lesson.languageId)) {
    throw createValidationError('Lesson parent unit does not belong to the lesson language.');
  }
  if (publishState === 'published' && language.status !== 'active') {
    throw createValidationError('Cannot publish a lesson under an inactive language.');
  }
  if (publishState === 'published' && unit.publishState !== 'published') {
    throw createValidationError('Cannot publish a lesson under an unpublished unit.');
  }

  const updatedLesson = await LessonModel.findByIdAndUpdate(
    lessonId,
    { $set: { publishState, deletedAt: null } },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!updatedLesson) {
    throw createNotFoundError('Lesson');
  }

  await writeCurriculumAuditLog({
    action: publishState === 'published' ? 'content.lesson.published' : 'content.lesson.unpublished',
    actorUserId,
    targetType: 'lesson',
    targetId: lessonId,
    metadata: {
      requestId: metadata.requestId,
      publishState,
    },
  });

  return toStaffLessonDto(updatedLesson);
}

export async function archiveStaffLesson(
  actorUserId: string,
  lessonId: string,
  metadata: StaffRequestMetadata,
) {
  const lesson = await LessonModel.findByIdAndUpdate(
    lessonId,
    {
      $set: {
        publishState: 'archived',
        deletedAt: new Date(),
      },
    },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!lesson) {
    throw createNotFoundError('Lesson');
  }

  await writeCurriculumAuditLog({
    action: 'content.lesson.archived',
    actorUserId,
    targetType: 'lesson',
    targetId: lessonId,
    metadata: {
      requestId: metadata.requestId,
    },
  });

  return toStaffLessonDto(lesson);
}

export async function reorderStaffUnitLessons(
  actorUserId: string,
  unitId: string,
  input: CurriculumReorderRequest,
  metadata: StaffRequestMetadata,
) {
  await assertUnitExists(unitId);

  const ids = input.items.map((item) => item.id);
  const lessons = await LessonModel.find({
    _id: { $in: ids },
    unitId,
    deletedAt: null,
  }).lean();

  if (lessons.length !== ids.length) {
    throw createValidationError('All reordered lessons must belong to the target unit.');
  }

  await LessonModel.bulkWrite(
    input.items.map((item) => ({
      updateOne: {
        filter: { _id: item.id, unitId },
        update: { $set: { order: item.order } },
      },
    })),
  );

  await writeCurriculumAuditLog({
    action: 'content.lessons.reordered',
    actorUserId,
    targetType: 'unit',
    targetId: unitId,
    metadata: {
      requestId: metadata.requestId,
      lessonCount: input.items.length,
    },
  });

  const reorderedLessons = await LessonModel.find({
    _id: { $in: ids },
    unitId,
  })
    .sort({ order: 1, _id: 1 })
    .lean();

  return {
    items: reorderedLessons.map(toStaffLessonSummaryDto),
  };
}

async function assertExerciseParent(lessonId: string) {
  const lesson = await LessonModel.findOne({
    _id: lessonId,
    deletedAt: null,
  }).lean();

  if (!lesson) {
    throw createValidationError('Lesson is not available.');
  }

  return lesson;
}

async function assertPublishableExerciseParent(lessonId: string) {
  const lesson = await assertExerciseParent(lessonId);
  const unit = await assertUnitExists(String(lesson.unitId));
  const language = await assertLanguageExists(String(lesson.languageId));

  if (String(unit.languageId) !== String(lesson.languageId)) {
    throw createValidationError('Lesson parent unit does not belong to the lesson language.');
  }
  if (language.status !== 'active') {
    throw createValidationError('Cannot publish an exercise under an inactive language.');
  }
  if (unit.publishState !== 'published') {
    throw createValidationError('Cannot publish an exercise under an unpublished unit.');
  }
  if (lesson.publishState !== 'published') {
    throw createValidationError('Cannot publish an exercise under an unpublished lesson.');
  }
}

async function getLessonIdsForExerciseQuery(query: StaffCurriculumListQuery) {
  if (!query.languageId && !query.unitId) {
    return null;
  }

  const lessons = await LessonModel.find({
    ...(query.languageId ? { languageId: query.languageId } : {}),
    ...(query.unitId ? { unitId: query.unitId } : {}),
    deletedAt: null,
  })
    .select({ _id: 1 })
    .lean();

  return lessons.map((lesson) => String(lesson._id));
}

export async function listStaffExercises(query: StaffCurriculumListQuery) {
  const { limit, skip } = getPagination(query);
  const lessonIds = await getLessonIdsForExerciseQuery(query);

  if (query.lessonId && lessonIds && !lessonIds.includes(query.lessonId)) {
    return createPaginatedResult([], 0, query);
  }

  const filter = {
    ...(query.lessonId
      ? { lessonId: query.lessonId }
      : lessonIds
        ? { lessonId: { $in: lessonIds } }
        : {}),
    ...(query.publishState ? { publishState: query.publishState } : {}),
    ...(query.includeArchived ? {} : { deletedAt: null }),
    ...buildSearchFilter(query.search, exerciseSearchFields),
  };
  const [items, totalItems] = await Promise.all([
    ExerciseModel.find(filter)
      .sort(buildStaffCurriculumSort(query))
      .skip(skip)
      .limit(limit)
      .lean(),
    ExerciseModel.countDocuments(filter),
  ]);

  return createPaginatedResult(items.map(toStaffExerciseDto), totalItems, query);
}

export async function getStaffExercise(exerciseId: string) {
  const exercise = await ExerciseModel.findById(exerciseId).lean();

  if (!exercise) {
    throw createNotFoundError('Exercise');
  }

  return toStaffExerciseDto(exercise);
}

export async function createStaffExercise(
  actorUserId: string,
  input: ExerciseCreateRequest,
  metadata: StaffRequestMetadata,
) {
  if (input.publishState === 'published') {
    await assertPublishableExerciseParent(input.lessonId);
  } else {
    await assertExerciseParent(input.lessonId);
  }

  const exercise = await ExerciseModel.create({
    ...input,
    options: input.options ?? [],
    scoring: input.scoring ?? null,
    explanation: input.explanation ?? null,
  });

  await writeCurriculumAuditLog({
    action: 'content.exercise.created',
    actorUserId,
    targetType: 'exercise',
    targetId: String(exercise._id),
    metadata: {
      requestId: metadata.requestId,
      lessonId: input.lessonId,
      publishState: exercise.publishState,
      type: exercise.type,
    },
  });

  return toStaffExerciseDto(exercise);
}

export async function updateStaffExercise(
  actorUserId: string,
  exerciseId: string,
  input: ExerciseUpdateRequest,
  metadata: StaffRequestMetadata,
) {
  const currentExercise = await ExerciseModel.findById(exerciseId).lean();

  if (!currentExercise) {
    throw createNotFoundError('Exercise');
  }

  const nextLessonId = input.lessonId ?? String(currentExercise.lessonId);
  if (input.publishState === 'published') {
    await assertPublishableExerciseParent(nextLessonId);
  } else {
    await assertExerciseParent(nextLessonId);
  }

  const exercise = await ExerciseModel.findByIdAndUpdate(
    exerciseId,
    {
      $set: input,
    },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!exercise) {
    throw createNotFoundError('Exercise');
  }

  await writeCurriculumAuditLog({
    action: 'content.exercise.updated',
    actorUserId,
    targetType: 'exercise',
    targetId: exerciseId,
    metadata: {
      requestId: metadata.requestId,
      updatedFields: Object.keys(input),
    },
  });

  return toStaffExerciseDto(exercise);
}

export async function setStaffExercisePublishState(
  actorUserId: string,
  exerciseId: string,
  publishState: 'draft' | 'published',
  metadata: StaffRequestMetadata,
) {
  const exercise = await ExerciseModel.findById(exerciseId).lean();

  if (!exercise) {
    throw createNotFoundError('Exercise');
  }

  if (publishState === 'published') {
    await assertPublishableExerciseParent(String(exercise.lessonId));
  } else {
    await assertExerciseParent(String(exercise.lessonId));
  }

  const updatedExercise = await ExerciseModel.findByIdAndUpdate(
    exerciseId,
    { $set: { publishState, deletedAt: null } },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!updatedExercise) {
    throw createNotFoundError('Exercise');
  }

  await writeCurriculumAuditLog({
    action: publishState === 'published' ? 'content.exercise.published' : 'content.exercise.unpublished',
    actorUserId,
    targetType: 'exercise',
    targetId: exerciseId,
    metadata: {
      requestId: metadata.requestId,
      publishState,
    },
  });

  return toStaffExerciseDto(updatedExercise);
}

export async function archiveStaffExercise(
  actorUserId: string,
  exerciseId: string,
  metadata: StaffRequestMetadata,
) {
  const exercise = await ExerciseModel.findByIdAndUpdate(
    exerciseId,
    {
      $set: {
        publishState: 'archived',
        deletedAt: new Date(),
      },
    },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!exercise) {
    throw createNotFoundError('Exercise');
  }

  await writeCurriculumAuditLog({
    action: 'content.exercise.archived',
    actorUserId,
    targetType: 'exercise',
    targetId: exerciseId,
    metadata: {
      requestId: metadata.requestId,
    },
  });

  return toStaffExerciseDto(exercise);
}

export async function reorderStaffLessonExercises(
  actorUserId: string,
  lessonId: string,
  input: CurriculumReorderRequest,
  metadata: StaffRequestMetadata,
) {
  await assertExerciseParent(lessonId);

  const ids = input.items.map((item) => item.id);
  const exercises = await ExerciseModel.find({
    _id: { $in: ids },
    lessonId,
    deletedAt: null,
  }).lean();

  if (exercises.length !== ids.length) {
    throw createValidationError('All reordered exercises must belong to the target lesson.');
  }

  await ExerciseModel.bulkWrite(
    input.items.map((item) => ({
      updateOne: {
        filter: { _id: item.id, lessonId },
        update: { $set: { order: item.order } },
      },
    })),
  );

  await writeCurriculumAuditLog({
    action: 'content.exercises.reordered',
    actorUserId,
    targetType: 'lesson',
    targetId: lessonId,
    metadata: {
      requestId: metadata.requestId,
      exerciseCount: input.items.length,
    },
  });

  const reorderedExercises = await ExerciseModel.find({
    _id: { $in: ids },
    lessonId,
  })
    .sort({ order: 1, _id: 1 })
    .lean();

  return {
    items: reorderedExercises.map(toStaffExerciseDto),
  };
}
