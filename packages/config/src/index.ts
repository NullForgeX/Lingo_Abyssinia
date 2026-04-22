import { z } from 'zod';

const NodeEnvSchema = z.enum(['development', 'test', 'production']).default('development');
const AppEnvSchema = z.enum(['local', 'staging', 'production']).default('local');
const DnsServersSchema = z
  .string()
  .optional()
  .transform((value) => {
    if (!value) {
      return undefined;
    }

    const servers = value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    return servers.length > 0 ? servers : undefined;
  });

const ApiEnvSchema = z
  .object({
    NODE_ENV: NodeEnvSchema,
    APP_ENV: AppEnvSchema,
    HOST: z.string().default('0.0.0.0'),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().min(1).optional(),
    DNS_SERVERS: DnsServersSchema,
    JWT_ACCESS_SECRET: z.string().min(1),
    JWT_REFRESH_SECRET: z.string().min(1),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:3000')
      .transform((value) => value.split(',').map((item) => item.trim())),
    COOKIE_SECURE: z
      .string()
      .default('false')
      .transform((value) => value === 'true'),
    OPENAPI_ENABLED: z
      .enum(['true', 'false'])
      .optional()
      .transform((value) => {
        if (value === undefined) {
          return undefined;
        }

        return value === 'true';
      }),
    ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().default(15),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
    PASSWORD_RESET_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().default(30),
    BCRYPT_SALT_ROUNDS: z.coerce.number().int().positive().default(12),
  })
  .transform((env) => ({
    ...env,
    OPENAPI_ENABLED:
      env.OPENAPI_ENABLED ??
      (env.APP_ENV === 'local' || env.APP_ENV === 'staging'),
  }));

export function createApiEnv(rawEnv: NodeJS.ProcessEnv) {
  return ApiEnvSchema.parse(rawEnv);
}

export type ApiEnv = ReturnType<typeof createApiEnv>;
