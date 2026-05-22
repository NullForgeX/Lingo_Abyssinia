import {
  ExerciseModel,
  LanguageModel,
  LessonModel,
  UnitModel,
  UserModel,
  connectDatabase,
  disconnectDatabase,
} from '@lingo/database';
import { createLogger } from '@lingo/logger';

import { countLaunchCatalog } from './data/course-catalog.js';
import { demoUsers } from './data/demo-users.js';
import { launchLanguageSlugs } from './data/language-catalog.js';
import type { SeederEnv } from './env.js';

const logger = createLogger('seeder.check');

export async function runSeedCheck(env: SeederEnv) {
  const expected = countLaunchCatalog();

  await connectDatabase(env.DATABASE_URL);

  try {
    const languages = await LanguageModel.find({
      slug: { $in: [...launchLanguageSlugs] },
      status: 'active',
      deletedAt: null,
    }).select('_id slug');

    const languageIds = languages.map((language) => language._id);
    const [units, lessons, exercises, users] = await Promise.all([
      UnitModel.countDocuments({
        languageId: { $in: languageIds },
        publishState: 'published',
        deletedAt: null,
      }),
      LessonModel.countDocuments({
        languageId: { $in: languageIds },
        publishState: 'published',
        deletedAt: null,
      }),
      ExerciseModel.countDocuments({
        lessonId: {
          $in: await LessonModel.find({ languageId: { $in: languageIds } }).distinct('_id'),
        },
        publishState: 'published',
        deletedAt: null,
      }),
      UserModel.find({
        email: { $in: demoUsers.map((user) => user.email) },
        status: 'active',
      }).select('email role'),
    ]);

    const missingUsers = demoUsers
      .map((user) => user.email)
      .filter((email) => !users.some((entry) => entry.email === email));

    const summary = {
      expected,
      actual: {
        languages: languages.length,
        units,
        lessons,
        exercises,
        demoUsers: users.length,
      },
      missingUsers,
      ok:
        languages.length === expected.languages &&
        units === expected.units &&
        lessons === expected.lessons &&
        exercises === expected.exercises &&
        missingUsers.length === 0,
    };

    logger.info('Launch seed check finished.', summary);

    if (!summary.ok) {
      throw new Error('Launch seed verification failed. Run `pnpm seed` and retry `pnpm seed:check`.');
    }

    return summary;
  } finally {
    await disconnectDatabase();
  }
}
