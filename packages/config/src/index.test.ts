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
  });
});
