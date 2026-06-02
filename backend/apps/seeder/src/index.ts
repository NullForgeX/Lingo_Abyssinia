import { loadSeederEnvFiles } from './load-env.js';
import { createSeederEnv } from './env.js';
import { runSeedCheck } from './check.js';
import { runSeed } from './seed/run.js';

loadSeederEnvFiles();

const args = process.argv.slice(2);
const command = args.find((value) => value === 'seed' || value === 'check') ?? 'seed';
const resetRequested = args.includes('--reset');

async function main() {
  const env = createSeederEnv({
    ...process.env,
    ...(resetRequested ? { SEED_RESET: 'true' } : {}),
  });

  if (command === 'seed') {
    await runSeed(env);
    return;
  }

  if (command === 'check') {
    await runSeedCheck(env);
    return;
  }

  throw new Error(`Unknown seeder command "${command}". Use "seed" or "check".`);
}

main().catch((error) => {
  console.error(
    JSON.stringify({
      level: 'error',
      scope: 'seeder',
      message: error instanceof Error ? error.message : String(error),
    }),
  );
  process.exit(1);
});
