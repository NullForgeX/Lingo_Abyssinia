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
  }))
  .superRefine((env, ctx) => {
    if (env.APP_ENV !== 'production') {
      return;
    }

    if (env.JWT_ACCESS_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_ACCESS_SECRET'],
        message: 'JWT_ACCESS_SECRET must be at least 32 characters in production.',
      });
    }

    if (env.JWT_REFRESH_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_REFRESH_SECRET must be at least 32 characters in production.',
      });
    }

    if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ in production.',
      });
    }

    if (!env.COOKIE_SECURE) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true in production.',
      });
    }

    if (env.CORS_ORIGINS.length === 0 || env.CORS_ORIGINS.every((origin) => origin.startsWith('http://localhost'))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CORS_ORIGINS'],
        message: 'CORS_ORIGINS must list non-localhost origins in production.',
      });
    }

    if (env.BCRYPT_SALT_ROUNDS < 10) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['BCRYPT_SALT_ROUNDS'],
        message: 'BCRYPT_SALT_ROUNDS must be at least 10 in production.',
      });
    }
  });

export function createApiEnv(rawEnv: NodeJS.ProcessEnv) {
  return ApiEnvSchema.parse(rawEnv);
}

export type ApiEnv = ReturnType<typeof createApiEnv>;
