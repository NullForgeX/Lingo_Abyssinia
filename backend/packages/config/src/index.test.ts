import { describe, expect, it } from 'vitest';

import { createApiEnv } from './index.js';

const validProductionSecrets = {
  JWT_ACCESS_SECRET: 'a'.repeat(32) + '-access',
  JWT_REFRESH_SECRET: 'b'.repeat(32) + '-refresh',
};

describe('config parsing', () => {
  it('parses required API environment values', () => {
    const env = createApiEnv({
      JWT_ACCESS_SECRET: 'access-secret',
      JWT_REFRESH_SECRET: 'refresh-secret',
      PORT: '4000',
      CORS_ORIGINS: 'http://localhost:3000',
    });

    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:3000']);
    expect(env.ACCESS_TOKEN_TTL_MINUTES).toBe(15);
    expect(env.BCRYPT_SALT_ROUNDS).toBe(12);
    expect(env.OPENAPI_ENABLED).toBe(true);
  });

  it('defaults OpenAPI docs off in production and honors explicit overrides', () => {
    const productionEnv = createApiEnv({
      APP_ENV: 'production',
      COOKIE_SECURE: 'true',
      CORS_ORIGINS: 'https://lingo.example.com',
      ...validProductionSecrets,
    });
    const overriddenEnv = createApiEnv({
      APP_ENV: 'production',
      OPENAPI_ENABLED: 'true',
      COOKIE_SECURE: 'true',
      CORS_ORIGINS: 'https://lingo.example.com',
      ...validProductionSecrets,
    });

    expect(productionEnv.OPENAPI_ENABLED).toBe(false);
    expect(overriddenEnv.OPENAPI_ENABLED).toBe(true);
  });

  it('refuses to parse production env when COOKIE_SECURE is false', () => {
    expect(() =>
      createApiEnv({
        APP_ENV: 'production',
        COOKIE_SECURE: 'false',
        CORS_ORIGINS: 'https://lingo.example.com',
        ...validProductionSecrets,
      }),
    ).toThrow(/COOKIE_SECURE/);
  });

  it('refuses to parse production env when JWT secrets are too short', () => {
    expect(() =>
      createApiEnv({
        APP_ENV: 'production',
        COOKIE_SECURE: 'true',
        CORS_ORIGINS: 'https://lingo.example.com',
        JWT_ACCESS_SECRET: 'short',
        JWT_REFRESH_SECRET: 'short-too',
      }),
    ).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('refuses to parse production env when JWT secrets are identical', () => {
    expect(() =>
      createApiEnv({
        APP_ENV: 'production',
        COOKIE_SECURE: 'true',
        CORS_ORIGINS: 'https://lingo.example.com',
        JWT_ACCESS_SECRET: validProductionSecrets.JWT_ACCESS_SECRET,
        JWT_REFRESH_SECRET: validProductionSecrets.JWT_ACCESS_SECRET,
      }),
    ).toThrow(/must differ/);
  });

  it('refuses to parse production env when CORS_ORIGINS falls back to localhost', () => {
    expect(() =>
      createApiEnv({
        APP_ENV: 'production',
        COOKIE_SECURE: 'true',
        ...validProductionSecrets,
      }),
    ).toThrow(/CORS_ORIGINS/);
  });

  it('refuses to parse production env when BCRYPT_SALT_ROUNDS is below the production floor', () => {
    expect(() =>
      createApiEnv({
        APP_ENV: 'production',
        COOKIE_SECURE: 'true',
        CORS_ORIGINS: 'https://lingo.example.com',
        BCRYPT_SALT_ROUNDS: '6',
        ...validProductionSecrets,
      }),
    ).toThrow(/BCRYPT_SALT_ROUNDS/);
  });

  it('still accepts short secrets and insecure cookies in non-production environments', () => {
    const localEnv = createApiEnv({
      APP_ENV: 'local',
      JWT_ACCESS_SECRET: 'short',
      JWT_REFRESH_SECRET: 'short-too',
    });
    expect(localEnv.COOKIE_SECURE).toBe(false);
  });
});
