import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  ExerciseModel,
  LanguageModel,
  LessonModel,
  UnitModel,
  UserModel,
  connectDatabase,
  disconnectDatabase,
} from '@lingo/database';
import { startMongoTestHarness, type MongoTestHarness } from '@lingo/testing';

import { countLaunchCatalog } from './data/course-catalog.js';
import { demoUsers } from './data/demo-users.js';
import { launchLanguageSlugs } from './data/language-catalog.js';
import { runSeedCheck } from './check.js';
import { createSeederEnv } from './env.js';
import { runSeed } from './seed/run.js';

let harness: MongoTestHarness;

beforeAll(async () => {
  harness = await startMongoTestHarness('lingo-seeder');
});

afterAll(async () => {
  await disconnectDatabase();
  await harness.stop();
});

beforeEach(async () => {
  await connectDatabase(harness.uri);
  await Promise.all([
    ExerciseModel.deleteMany({}),
    LessonModel.deleteMany({}),
    UnitModel.deleteMany({}),
    LanguageModel.deleteMany({}),
    UserModel.deleteMany({}),
  ]);
  await disconnectDatabase();
});

function createTestEnv() {
  return createSeederEnv({
    APP_ENV: 'local',
    DATABASE_URL: harness.uri,
    SEED_DEMO_PASSWORD: 'LaunchDemo123!',
    SEED_RESET: 'false',
    SEED_ALLOW_PRODUCTION: 'false',
    BCRYPT_SALT_ROUNDS: '4',
  });
}

describe('launch seeder', () => {
  it('seeds launch languages, curriculum, and demo users', async () => {
    const expected = countLaunchCatalog();
    const env = createTestEnv();

    const summary = await runSeed(env);

    expect(summary.curriculum).toEqual(expected);
    expect(summary.users).toHaveLength(demoUsers.length);

    await connectDatabase(harness.uri);

    const activeLanguages = await LanguageModel.countDocuments({
      slug: { $in: [...launchLanguageSlugs] },
      status: 'active',
    });
    const publishedUnits = await UnitModel.countDocuments({ publishState: 'published' });
    const publishedLessons = await LessonModel.countDocuments({ publishState: 'published' });
    const publishedExercises = await ExerciseModel.countDocuments({ publishState: 'published' });
    const learner = await UserModel.findOne({ email: 'learner@lingoabyssinia.com' }).select(
      'role status',
    );

    expect(activeLanguages).toBe(expected.languages);
    expect(publishedUnits).toBe(expected.units);
    expect(publishedLessons).toBe(expected.lessons);
    expect(publishedExercises).toBe(expected.exercises);
    expect(learner?.role).toBe('learner');
    expect(learner?.status).toBe('active');

    await disconnectDatabase();

    await expect(runSeedCheck(env)).resolves.toMatchObject({
      ok: true,
      expected,
    });
  });

  it('can reset and re-seed launch curriculum', async () => {
    const env = createSeederEnv({
      APP_ENV: 'local',
      DATABASE_URL: harness.uri,
      SEED_DEMO_PASSWORD: 'LaunchDemo123!',
      SEED_RESET: 'true',
      SEED_ALLOW_PRODUCTION: 'false',
      BCRYPT_SALT_ROUNDS: '4',
    });

    await runSeed(createTestEnv());
    await runSeed(env);

    await expect(runSeedCheck(env)).resolves.toMatchObject({
      ok: true,
    });
  });
});
