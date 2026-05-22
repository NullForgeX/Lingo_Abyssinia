import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { disconnectDatabase } from '@lingo/database';

import { createApp } from '../app.js';

import {
  applyTestEnv,
  startSharedTestHarness,
  stopSharedTestHarness,
  type MongoTestHarness,
} from './helpers/test-harness.js';

describe('readiness endpoint reflects database state', () => {
  let mongoHarness: MongoTestHarness | undefined;

  beforeAll(async () => {
    mongoHarness = await startSharedTestHarness('lingo_readiness_test');
  }, 180_000);

  afterAll(async () => {
    await stopSharedTestHarness(mongoHarness);
  }, 180_000);

  it('returns 200 with status=ready when the database is connected', async () => {
    applyTestEnv(mongoHarness!.uri);
    const app = createApp();

    const response = await request(app).get('/readyz');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('ready');
    expect(response.body.data.database.readyState).toBe(1);
  });

  it('returns 200 with status=ready when DATABASE_URL is not configured (single-instance deploys)', async () => {
    applyTestEnv(mongoHarness!.uri);
    delete process.env.DATABASE_URL;
    const app = createApp();

    const response = await request(app).get('/readyz');

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('ready');
  });

  it('returns 503 with status=not_ready when DATABASE_URL is set but the database is not connected', async () => {
    applyTestEnv(mongoHarness!.uri);
    const app = createApp();

    await disconnectDatabase();

    try {
      const response = await request(app).get('/readyz');

      expect(response.status).toBe(503);
      expect(response.body.data.status).toBe('not_ready');
      expect(response.body.data.database.readyState).toBe(0);
    } finally {
      // Reconnect for any later tests that share the harness.
      const { connectDatabase } = await import('@lingo/database');
      await connectDatabase(mongoHarness!.uri);
    }
  });
});
