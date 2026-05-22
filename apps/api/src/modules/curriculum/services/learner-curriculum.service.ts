import type {
  LearnerCurriculumListQuery,
  LearnerLanguageListQuery,
} from '@lingo/contracts';
import {
  AuditLogModel,
  ExerciseModel,
  LanguageModel,
  LessonModel,
  UnitModel,
  UserModel,
} from '@lingo/database';

import { toUserProfile } from '../../../lib/auth/current-user.js';
import { AppError } from '../../../lib/http/app-error.js';
import {
  buildLearnerCurriculumSort,
  getLearnerLanguageVisibilityFilter,
  getLearnerPublishableVisibilityFilter,
  toLearnerExerciseDto,
  toLearnerLanguageDetailDto,
  toLearnerLanguageSummaryDto,
  toLearnerLessonDetailDto,
  toLearnerLessonSummaryDto,
  toLearnerUnitSummaryDto,
} from './curriculum.dto.js';

type LearnerRequestMetadata = {
  requestId: string;
};

const languageSearchFields = [
  'name',
  'nativeName',
  'slug',
  'summary',
  'description',
] as const;
const unitSearchFields = ['title', 'slug', 'summary', 'description'] as const;
const lessonSearchFields = ['title', 'slug', 'summary'] as const;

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

function buildSearchFilter(
  search: string | undefined,
  fields: readonly string[],
) {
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

function getPagination(query: LearnerCurriculumListQuery) {
  return {
    limit: query.pageSize,
    skip: (query.page - 1) * query.pageSize,
  };
}

function createPaginatedResult<TItem>(
  items: TItem[],
  totalItems: number,
  query: LearnerCurriculumListQuery,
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

async function writeLearnerCurriculumAuditLog(input: {
  action: string;
  actorUserId: string;
  metadata: LearnerRequestMetadata & Record<string, unknown>;
  targetId: string;
  targetType: 'language' | 'user';
}) {
  await AuditLogModel.create({
    action: input.action,
    actorUserId: input.actorUserId,
    targetType: input.targetType,
    targetId: input.targetId,
    metadata: input.metadata,
  });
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

  return lesson;
}

async function getVisibleUnitIdsForLanguage(languageId: string) {
  await getVisibleLanguage(languageId);

  const units = await UnitModel.find({
    languageId,
    ...getLearnerPublishableVisibilityFilter(),
  })
    .select({ _id: 1 })
    .lean();

  return units.map((unit) => String(unit._id));
}

async function getVisibleLessonIdsForLanguage(languageId: string) {
  const unitIds = await getVisibleUnitIdsForLanguage(languageId);

  if (unitIds.length === 0) {
    return [];
  }

  const lessons = await LessonModel.find({
    languageId,
    unitId: { $in: unitIds },
    ...getLearnerPublishableVisibilityFilter(),
  })
    .select({ _id: 1 })
    .lean();

  return lessons.map((lesson) => String(lesson._id));
}

export async function listLearnerLanguages(query: LearnerLanguageListQuery) {
  const { limit, skip } = getPagination(query);
  const filter = {
    ...getLearnerLanguageVisibilityFilter(),
    ...buildSearchFilter(query.search, languageSearchFields),
  };
  const [items, totalItems] = await Promise.all([
    LanguageModel.find(filter)
      .sort(buildLearnerCurriculumSort(query))
      .skip(skip)
      .limit(limit)
      .lean(),
    LanguageModel.countDocuments(filter),
  ]);

  return createPaginatedResult(
    items.map(toLearnerLanguageSummaryDto),
    totalItems,
    query,
  );
}

export async function getLearnerLanguage(languageId: string) {
  return toLearnerLanguageDetailDto(await getVisibleLanguage(languageId));
}

export async function selectLearnerLanguage(
  learnerUserId: string,
  languageId: string,
  metadata: LearnerRequestMetadata,
) {
  await getVisibleLanguage(languageId);

  const user = await UserModel.findByIdAndUpdate(
    learnerUserId,
    { $set: { preferredLanguageId: languageId } },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!user) {
    throw createValidationError('Learner account is not available.');
  }

  await writeLearnerCurriculumAuditLog({
    action: 'learning.language.selected',
    actorUserId: learnerUserId,
    targetType: 'language',
    targetId: languageId,
    metadata: {
      requestId: metadata.requestId,
    },
  });

  return toUserProfile(user);
}

export async function listLearnerUnits(
  languageId: string,
  query: LearnerCurriculumListQuery,
) {
  await getVisibleLanguage(languageId);

  const { limit, skip } = getPagination(query);
  const filter = {
    languageId,
    ...getLearnerPublishableVisibilityFilter(),
    ...buildSearchFilter(query.search, unitSearchFields),
  };
  const [items, totalItems] = await Promise.all([
    UnitModel.find(filter)
      .sort(buildLearnerCurriculumSort(query))
      .skip(skip)
      .limit(limit)
      .lean(),
    UnitModel.countDocuments(filter),
  ]);

  return createPaginatedResult(
    items.map(toLearnerUnitSummaryDto),
    totalItems,
    query,
  );
}

export async function listLearnerLessonsByUnit(
  unitId: string,
  query: LearnerCurriculumListQuery,
) {
  const unit = await getVisibleUnit(unitId);
  const { limit, skip } = getPagination(query);
  const filter = {
    languageId: String(unit.languageId),
    unitId,
    ...getLearnerPublishableVisibilityFilter(),
    ...buildSearchFilter(query.search, lessonSearchFields),
  };
  const [items, totalItems] = await Promise.all([
    LessonModel.find(filter)
      .sort(buildLearnerCurriculumSort(query))
      .skip(skip)
      .limit(limit)
      .lean(),
    LessonModel.countDocuments(filter),
  ]);

  return createPaginatedResult(
    items.map(toLearnerLessonSummaryDto),
    totalItems,
    query,
  );
}

export async function getLearnerLesson(lessonId: string) {
  return toLearnerLessonDetailDto(await getVisibleLesson(lessonId));
}

export async function listLearnerLessonExercises(
  lessonId: string,
  query: LearnerCurriculumListQuery,
) {
  await getVisibleLesson(lessonId);

  const { limit, skip } = getPagination(query);
  const filter = {
    lessonId,
    ...getLearnerPublishableVisibilityFilter(),
  };
  const [items, totalItems] = await Promise.all([
    ExerciseModel.find(filter)
      .sort(buildLearnerCurriculumSort(query))
      .skip(skip)
      .limit(limit)
      .lean(),
    ExerciseModel.countDocuments(filter),
  ]);

  return createPaginatedResult(
    items.map(toLearnerExerciseDto),
    totalItems,
    query,
  );
}

export async function searchLearnerLessons(query: LearnerCurriculumListQuery) {
  const { limit, skip } = getPagination(query);
  let languageIds: string[] | null = null;
  let unitIds: string[] | null = null;

  if (query.unitId) {
    const unit = await getVisibleUnit(query.unitId);

    if (query.languageId) {
      await getVisibleLanguage(query.languageId);

      if (String(unit.languageId) !== query.languageId) {
        return createPaginatedResult([], 0, query);
      }
    }

    languageIds = [String(unit.languageId)];
    unitIds = [query.unitId];
  } else if (query.languageId) {
    languageIds = [query.languageId];
    unitIds = await getVisibleUnitIdsForLanguage(query.languageId);

    if (unitIds.length === 0) {
      return createPaginatedResult([], 0, query);
    }
  } else {
    const languages = await LanguageModel.find(
      getLearnerLanguageVisibilityFilter(),
    )
      .select({ _id: 1 })
      .lean();

    languageIds = languages.map((language) => String(language._id));
    if (languageIds.length === 0) {
      return createPaginatedResult([], 0, query);
    }

    const units = await UnitModel.find({
      languageId: { $in: languageIds },
      ...getLearnerPublishableVisibilityFilter(),
    })
      .select({ _id: 1 })
      .lean();

    unitIds = units.map((unit) => String(unit._id));
    if (unitIds.length === 0) {
      return createPaginatedResult([], 0, query);
    }
  }

  if (query.languageId) {
    const visibleLessonIds = query.unitId
      ? null
      : await getVisibleLessonIdsForLanguage(query.languageId);

    if (visibleLessonIds?.length === 0) {
      return createPaginatedResult([], 0, query);
    }

    if (!query.unitId) {
      const [items, totalItems] = await Promise.all([
        LessonModel.find({
          _id: { $in: visibleLessonIds },
          ...buildSearchFilter(query.search, lessonSearchFields),
        })
          .sort(buildLearnerCurriculumSort(query))
          .skip(skip)
          .limit(limit)
          .lean(),
        LessonModel.countDocuments({
          _id: { $in: visibleLessonIds },
          ...buildSearchFilter(query.search, lessonSearchFields),
        }),
      ]);

      return createPaginatedResult(
        items.map(toLearnerLessonSummaryDto),
        totalItems,
        query,
      );
    }
  }

  const filter = {
    ...(languageIds ? { languageId: { $in: languageIds } } : {}),
    ...(unitIds ? { unitId: { $in: unitIds } } : {}),
    ...getLearnerPublishableVisibilityFilter(),
    ...buildSearchFilter(query.search, lessonSearchFields),
  };
  const [items, totalItems] = await Promise.all([
    LessonModel.find(filter)
      .sort(buildLearnerCurriculumSort(query))
      .skip(skip)
      .limit(limit)
      .lean(),
    LessonModel.countDocuments(filter),
  ]);

  return createPaginatedResult(
    items.map(toLearnerLessonSummaryDto),
    totalItems,
    query,
  );
}
