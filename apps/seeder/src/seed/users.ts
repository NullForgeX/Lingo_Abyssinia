import bcrypt from 'bcryptjs';

import { UserModel } from '@lingo/database';

import { demoUsers } from '../data/demo-users.js';
import type { SeederEnv } from '../env.js';

export async function seedDemoUsers(env: SeederEnv) {
  const passwordHash = await bcrypt.hash(env.SEED_DEMO_PASSWORD, env.BCRYPT_SALT_ROUNDS);
  const results = [];

  for (const user of demoUsers) {
    const persisted = await UserModel.findOneAndUpdate(
      { email: user.email },
      {
        $set: {
          displayName: user.displayName,
          role: user.role,
          status: 'active',
          passwordHash,
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );

    results.push({
      email: persisted.email,
      role: persisted.role,
      id: String(persisted._id),
    });
  }

  return results;
}
