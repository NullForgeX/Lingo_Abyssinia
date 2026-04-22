import { describe, expect, it } from 'vitest';

import { createApiEnv } from './index.js';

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
      JWT_ACCESS_SECRET: 'access-secret',
      JWT_REFRESH_SECRET: 'refresh-secret',
    });
    const overriddenEnv = createApiEnv({
      APP_ENV: 'production',
      OPENAPI_ENABLED: 'true',
      JWT_ACCESS_SECRET: 'access-secret',
      JWT_REFRESH_SECRET: 'refresh-secret',
    });

    expect(productionEnv.OPENAPI_ENABLED).toBe(false);
    expect(overriddenEnv.OPENAPI_ENABLED).toBe(true);
  });
});
