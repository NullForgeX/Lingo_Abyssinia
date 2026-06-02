import { connectDatabase, disconnectDatabase } from '@lingo/database';
import { createLogger } from '@lingo/logger';

import { countLaunchCatalog } from '../data/course-catalog.js';
import type { SeederEnv } from '../env.js';
import { seedLaunchCurriculum } from './curriculum.js';
import { resetLaunchCurriculum } from './reset.js';
import { seedDemoUsers } from './users.js';

const logger = createLogger('seeder');

export async function runSeed(env: SeederEnv) {
  const expected = countLaunchCatalog();

  await connectDatabase(env.DATABASE_URL);

  try {
    if (env.SEED_RESET) {
      const resetSummary = await resetLaunchCurriculum();
      logger.info('Launch curriculum reset completed.', resetSummary);
    }

    const curriculumSummary = await seedLaunchCurriculum();
    const users = await seedDemoUsers(env);

    const summary = {
      expectedCatalog: expected,
      curriculum: curriculumSummary,
      users: users.map((user) => ({ email: user.email, role: user.role })),
      demoPasswordNote:
        'Demo accounts use SEED_DEMO_PASSWORD from apps/seeder/.env (default LaunchDemo123!).',
    };

    logger.info('Launch seed completed.', summary);
    return summary;
  } finally {
    await disconnectDatabase();
  }
}
