import {
  ExerciseModel,
  LanguageModel,
  LessonModel,
  UnitModel,
} from '@lingo/database';
import type { Types } from 'mongoose';

import { launchCourses, type CatalogExercise } from '../data/course-catalog.js';
import {
  languageCatalog,
  launchLanguageSlugs,
  proficiencyLevels,
} from '../data/language-catalog.js';
import { slugify } from '../slug.js';
import { mapCatalogExercise } from './exercise-mapper.js';

export type CurriculumSeedSummary = {
  languages: number;
  units: number;
  lessons: number;
  exercises: number;
};

export async function seedLaunchCurriculum(): Promise<CurriculumSeedSummary> {
  let unitCount = 0;
  let lessonCount = 0;
  let exerciseCount = 0;

  for (const slug of launchLanguageSlugs) {
    const metadata = languageCatalog[slug];
    const course = launchCourses.find((entry) => entry.language === slug);

    if (!course) {
      throw new Error(`Missing launch course definition for ${slug}.`);
    }

    const language = await LanguageModel.findOneAndUpdate(
      { slug },
      {
        $set: {
          name: metadata.name,
          nativeName: metadata.nativeName,
          summary: metadata.summary,
          description: metadata.description,
          script: metadata.script,
          proficiencyLevels: [...proficiencyLevels],
          status: 'active',
          deletedAt: null,
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );

    for (const [unitIndex, unit] of course.units.entries()) {
      const unitSlug = slugify(unit.title);
      const persistedUnit = await UnitModel.findOneAndUpdate(
        { languageId: language._id, slug: unitSlug },
        {
          $set: {
            languageId: language._id,
            title: unit.title,
            slug: unitSlug,
            summary: unit.description,
            description: unit.description,
            order: unitIndex,
            publishState: 'published',
            deletedAt: null,
          },
        },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      );
      unitCount += 1;

      for (const [lessonIndex, lesson] of unit.lessons.entries()) {
        const lessonSlug = slugify(lesson.title);
        const persistedLesson = await LessonModel.findOneAndUpdate(
          { unitId: persistedUnit._id, slug: lessonSlug },
          {
            $set: {
              languageId: language._id,
              unitId: persistedUnit._id,
              title: lesson.title,
              slug: lessonSlug,
              summary: lesson.description,
              order: lessonIndex,
              publishState: 'published',
              contentBlocks: [
                {
                  type: 'text',
                  heading: 'Lesson focus',
                  body: lesson.description,
                },
                {
                  type: 'example',
                  heading: 'Practice goal',
                  body: `Complete the exercises to earn ${lesson.xpReward} XP in this lesson path.`,
                },
              ],
              deletedAt: null,
            },
          },
          { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
        );
        lessonCount += 1;

        await syncLessonExercises(persistedLesson._id as Types.ObjectId, lesson.exercises);
        exerciseCount += lesson.exercises.length;
      }
    }
  }

  return {
    languages: launchLanguageSlugs.length,
    units: unitCount,
    lessons: lessonCount,
    exercises: exerciseCount,
  };
}

async function syncLessonExercises(lessonId: Types.ObjectId, exercises: CatalogExercise[]) {
  const existing = await ExerciseModel.find({ lessonId }).select('_id order');
  const desiredOrders = exercises.map((_, index) => index);

  const staleIds = existing
    .filter((exercise) => !desiredOrders.includes(exercise.order))
    .map((exercise) => exercise._id);

  if (staleIds.length > 0) {
    await ExerciseModel.deleteMany({ _id: { $in: staleIds } });
  }

  for (const [order, exercise] of exercises.entries()) {
    const mapped = mapCatalogExercise(exercise, order);

    await ExerciseModel.findOneAndUpdate(
      { lessonId, order },
      {
        $set: {
          lessonId,
          ...mapped,
          deletedAt: null,
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
  }
}
