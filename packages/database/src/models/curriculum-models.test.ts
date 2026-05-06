import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { connectDatabase, disconnectDatabase } from '../connection.js';
import { startMongoTestHarness, type MongoTestHarness } from '@lingo/testing';
import { ExerciseModel } from './exercise.js';
import { LanguageModel } from './language.js';
import { LessonModel } from './lesson.js';
import { UnitModel } from './unit.js';

describe('database curriculum models', () => {
  let mongoHarness: MongoTestHarness | undefined;

  beforeAll(async () => {
    mongoHarness = await startMongoTestHarness('lingo_curriculum_database_test');
    await connectDatabase(mongoHarness.uri);

    await Promise.all([
      LanguageModel.init(),
      UnitModel.init(),
      LessonModel.init(),
      ExerciseModel.init(),
    ]);
    await Promise.all([
      LanguageModel.syncIndexes(),
      UnitModel.syncIndexes(),
      LessonModel.syncIndexes(),
      ExerciseModel.syncIndexes(),
    ]);
  }, 180_000);

  beforeEach(async () => {
    await Promise.all([
      ExerciseModel.deleteMany({}),
      LessonModel.deleteMany({}),
      UnitModel.deleteMany({}),
      LanguageModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoHarness) {
      await mongoHarness.stop();
    }
  }, 180_000);

  it('creates the curriculum hierarchy with expected defaults', async () => {
    const language = await LanguageModel.create({
      name: 'Amharic',
      slug: 'amharic',
      script: 'Ethiopic',
      proficiencyLevels: [{ code: 'beginner', label: 'Beginner', order: 0 }],
      status: 'active',
    });
    const unit = await UnitModel.create({
      languageId: language._id,
      title: 'Greetings',
      slug: 'greetings',
      order: 0,
    });
    const lesson = await LessonModel.create({
      languageId: language._id,
      unitId: unit._id,
      title: 'Morning Greetings',
      slug: 'morning-greetings',
      order: 0,
      contentBlocks: [{ type: 'text', body: 'Selam.' }],
    });
    const exercise = await ExerciseModel.create({
      lessonId: lesson._id,
      type: 'multiple_choice',
      order: 0,
      prompt: { text: 'Choose the greeting.' },
      options: [{ id: 'a', label: 'Selam' }],
      scoring: { maxScore: 1, correctOptionIds: ['a'] },
    });

    expect(unit.publishState).toBe('draft');
    expect(lesson.publishState).toBe('draft');
    expect(exercise.publishState).toBe('draft');
    expect(exercise.prompt.text).toBe('Choose the greeting.');
  });

  it('enforces unique slugs within hierarchy scopes', async () => {
    const language = await LanguageModel.create({
      name: 'Amharic',
      slug: 'amharic',
      script: 'Ethiopic',
      proficiencyLevels: [{ code: 'beginner', label: 'Beginner', order: 0 }],
    });

    await expect(
      LanguageModel.create({
        name: 'Amharic Duplicate',
        slug: 'amharic',
        script: 'Ethiopic',
        proficiencyLevels: [{ code: 'beginner', label: 'Beginner', order: 0 }],
      }),
    ).rejects.toThrow();

    await UnitModel.create({
      languageId: language._id,
      title: 'Greetings',
      slug: 'greetings',
      order: 0,
    });
    await expect(
      UnitModel.create({
        languageId: language._id,
        title: 'Duplicate Greetings',
        slug: 'greetings',
        order: 1,
      }),
    ).rejects.toThrow();
  });

  it('enforces enum and bounded payload validation', async () => {
    const language = await LanguageModel.create({
      name: 'Amharic',
      slug: 'amharic',
      script: 'Ethiopic',
      proficiencyLevels: [{ code: 'beginner', label: 'Beginner', order: 0 }],
    });
    const unit = await UnitModel.create({
      languageId: language._id,
      title: 'Greetings',
      slug: 'greetings',
      order: 0,
    });

    await expect(
      LessonModel.create({
        languageId: language._id,
        unitId: unit._id,
        title: 'Invalid Lesson',
        slug: 'invalid-lesson',
        order: 0,
        publishState: 'live',
      }),
    ).rejects.toThrow();

    await expect(
      LessonModel.create({
        languageId: language._id,
        unitId: unit._id,
        title: 'Large Lesson',
        slug: 'large-lesson',
        order: 0,
        contentBlocks: Array.from({ length: 101 }, () => ({ type: 'text', body: 'Selam.' })),
      }),
    ).rejects.toThrow();
  });

  it('supports index-backed query patterns for later phases', async () => {
    const language = await LanguageModel.create({
      name: 'Amharic',
      slug: 'amharic',
      script: 'Ethiopic',
      proficiencyLevels: [{ code: 'beginner', label: 'Beginner', order: 0 }],
      status: 'active',
    });
    const unit = await UnitModel.create({
      languageId: language._id,
      title: 'Greetings',
      slug: 'greetings',
      order: 0,
      publishState: 'published',
    });
    const lesson = await LessonModel.create({
      languageId: language._id,
      unitId: unit._id,
      title: 'Morning Greetings',
      slug: 'morning-greetings',
      order: 0,
      publishState: 'published',
    });
    await ExerciseModel.create({
      lessonId: lesson._id,
      type: 'multiple_choice',
      order: 0,
      publishState: 'published',
      prompt: { text: 'Choose the greeting.' },
    });

    await expect(
      UnitModel.find({ languageId: language._id, publishState: 'published' })
        .sort({ order: 1 })
        .exec(),
    ).resolves.toHaveLength(1);
    await expect(
      LessonModel.find({ unitId: unit._id, publishState: 'published' }).sort({ order: 1 }).exec(),
    ).resolves.toHaveLength(1);
    await expect(
      ExerciseModel.find({ lessonId: lesson._id, publishState: 'published' })
        .sort({ order: 1 })
        .exec(),
    ).resolves.toHaveLength(1);
  });
});
