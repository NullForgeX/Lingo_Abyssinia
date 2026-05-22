import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../app.js';

import {
  applyTestEnv,
  clearAllCollections,
  startSharedTestHarness,
  stopSharedTestHarness,
  type MongoTestHarness,
} from './helpers/test-harness.js';

describe('security headers and CSP profile', () => {
  let mongoHarness: MongoTestHarness | undefined;

  beforeAll(async () => {
    mongoHarness = await startSharedTestHarness('lingo_security_headers_test');
  }, 180_000);

  beforeEach(async () => {
    await clearAllCollections();
  });

  afterAll(async () => {
    await stopSharedTestHarness(mongoHarness);
  }, 180_000);

  it('emits restrictive CSP when OpenAPI docs are disabled', async () => {
    applyTestEnv(mongoHarness!.uri);
    process.env.OPENAPI_ENABLED = 'false';

    const app = createApp();
    const response = await request(app).get('/healthz');
    const csp = response.headers['content-security-policy'];

    expect(csp).toBeDefined();
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['referrer-policy']).toBe('no-referrer');
    expect(response.headers['x-powered-by']).toBeUndefined();

    delete process.env.OPENAPI_ENABLED;
  });

  it('keeps Swagger UI compatible CSP when docs are enabled', async () => {
    applyTestEnv(mongoHarness!.uri);
    process.env.OPENAPI_ENABLED = 'true';

    const app = createApp();
    const response = await request(app).get('/healthz');
    const csp = response.headers['content-security-policy'];

    expect(csp).toBeDefined();
    // Swagger UI relies on inline scripts so we accept 'unsafe-inline' when docs are on.
    expect(csp).toMatch(/script-src[^;]*'unsafe-inline'/);

    delete process.env.OPENAPI_ENABLED;
  });

  it('does not advertise the Express server fingerprint', async () => {
    applyTestEnv(mongoHarness!.uri);
    const app = createApp();
    const response = await request(app).get('/healthz');

    expect(response.headers['x-powered-by']).toBeUndefined();
  });
});
