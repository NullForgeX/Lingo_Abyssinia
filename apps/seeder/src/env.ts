import { z } from 'zod';

const SeederEnvSchema = z
  .object({
    APP_ENV: z.enum(['local', 'staging', 'production']).default('local'),
    DATABASE_URL: z.string().min(1),
    SEED_DEMO_PASSWORD: z.string().min(8).default('LaunchDemo123!'),
    SEED_RESET: z
      .string()
      .default('false')
      .transform((value) => value === 'true'),
    SEED_ALLOW_PRODUCTION: z
      .string()
      .default('false')
      .transform((value) => value === 'true'),
    BCRYPT_SALT_ROUNDS: z.coerce.number().int().positive().default(12),
  })
  .superRefine((env, ctx) => {
    if (env.APP_ENV !== 'production') {
      return;
    }

    if (!env.SEED_ALLOW_PRODUCTION) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['SEED_ALLOW_PRODUCTION'],
        message:
          'Refusing to seed production. Set SEED_ALLOW_PRODUCTION=true only for an approved maintenance window.',
      });
    }
  });

export function createSeederEnv(rawEnv: NodeJS.ProcessEnv = process.env) {
  return SeederEnvSchema.parse(rawEnv);
}

export type SeederEnv = ReturnType<typeof createSeederEnv>;
