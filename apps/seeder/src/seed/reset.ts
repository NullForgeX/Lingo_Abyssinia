import {
  ExerciseModel,
  LanguageModel,
  LessonModel,
  UnitModel,
} from '@lingo/database';

import { launchLanguageSlugs } from '../data/language-catalog.js';

export async function resetLaunchCurriculum() {
  const languages = await LanguageModel.find({
    slug: { $in: [...launchLanguageSlugs] },
  }).select('_id');

  const languageIds = languages.map((language) => language._id);

  if (languageIds.length === 0) {
    return {
      deletedLanguages: 0,
      deletedUnits: 0,
      deletedLessons: 0,
      deletedExercises: 0,
    };
  }

  const lessons = await LessonModel.find({ languageId: { $in: languageIds } }).select('_id');
  const lessonIds = lessons.map((lesson) => lesson._id);

  const [deletedExercises, deletedLessons, deletedUnits, deletedLanguages] = await Promise.all([
    lessonIds.length > 0
      ? ExerciseModel.deleteMany({ lessonId: { $in: lessonIds } })
      : { deletedCount: 0 },
    LessonModel.deleteMany({ languageId: { $in: languageIds } }),
    UnitModel.deleteMany({ languageId: { $in: languageIds } }),
    LanguageModel.deleteMany({ slug: { $in: [...launchLanguageSlugs] } }),
  ]);

  return {
    deletedLanguages: deletedLanguages.deletedCount ?? 0,
    deletedUnits: deletedUnits.deletedCount ?? 0,
    deletedLessons: deletedLessons.deletedCount ?? 0,
    deletedExercises: deletedExercises.deletedCount ?? 0,
  };
}
