import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';

import {
  AuthTokenModel,
  AuditLogModel,
  SessionModel,
  UserModel,
  connectDatabase,
  disconnectDatabase,
} from '@lingo/database';
import { createCookieHeader, getSetCookieHeaders } from '@lingo/testing';

import { createApp } from './app.js';

const originalEnv = { ...process.env };

function getExternalDatabaseUrl() {
  const baseDatabaseUrl = process.env.TEST_DATABASE_URL_BASE;

  if (!baseDatabaseUrl) {
    return null;
  }

  return `${baseDatabaseUrl.replace(/\/$/, '')}/lingo_api_test`;
}

function applyTestEnv(databaseUrl: string) {
  process.env = {
    ...process.env,
    NODE_ENV: 'test',
    APP_ENV: 'local',
    HOST: '127.0.0.1',
    PORT: '4000',
    DATABASE_URL: databaseUrl,
    CORS_ORIGINS: 'http://localhost:3000',
    COOKIE_SECURE: 'false',
    JWT_ACCESS_SECRET: 'test-access-secret',
    JWT_REFRESH_SECRET: 'test-refresh-secret',
    ACCESS_TOKEN_TTL_MINUTES: '15',
    REFRESH_TOKEN_TTL_DAYS: '30',
    PASSWORD_RESET_TOKEN_TTL_MINUTES: '30',
    BCRYPT_SALT_ROUNDS: '4',
  };
}

async function clearCollections() {
  await Promise.all([
    AuthTokenModel.deleteMany({}),
    AuditLogModel.deleteMany({}),
    SessionModel.deleteMany({}),
    UserModel.deleteMany({}),
  ]);
}

function getPasswordResetTokenFromLogs(logSpy: ReturnType<typeof vi.spyOn>) {
  for (const call of logSpy.mock.calls) {
    const [serialized] = call;

    if (typeof serialized !== 'string') {
      continue;
    }

    const parsed = JSON.parse(serialized) as {
      message?: string;
      meta?: {
        passwordResetToken?: string;
      };
    };

    if (parsed.message === 'Password reset token issued for development use') {
      return parsed.meta?.passwordResetToken ?? null;
    }
  }

  return null;
}

describe('createApp', () => {
  let mongoServer: MongoMemoryServer | undefined;

  beforeAll(async () => {
    const databaseUrl = getExternalDatabaseUrl();

    if (databaseUrl) {
      applyTestEnv(databaseUrl);
      await connectDatabase(databaseUrl);
    } else {
      mongoServer = await MongoMemoryServer.create();
      applyTestEnv(mongoServer.getUri());
      await connectDatabase(mongoServer.getUri());
    }

    await Promise.all([
      UserModel.init(),
      SessionModel.init(),
      AuthTokenModel.init(),
      AuditLogModel.init(),
    ]);
  }, 180_000);

  beforeEach(async () => {
    vi.restoreAllMocks();
    await clearCollections();
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoServer) {
      await mongoServer.stop();
    }
    process.env = originalEnv;
  }, 180_000);

  it('registers health routes', async () => {
    const app = createApp();
    const response = await request(app).get('/healthz');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });

  it('serves OpenAPI JSON and Swagger UI when docs are enabled', async () => {
    const app = createApp();
    const openApiResponse = await request(app).get('/openapi.json');
    const docsResponse = await request(app).get('/docs');

    expect(openApiResponse.status).toBe(200);
    expect(openApiResponse.body.info.title).toBe('Lingo-Abyssinia API');
    expect(openApiResponse.body.info.version).toBe('v1');
    expect(openApiResponse.body.tags.map((tag: { name: string }) => tag.name)).toEqual([
      'System',
      'Platform',
      'Auth',
    ]);
    expect(openApiResponse.body.components.securitySchemes.AccessTokenCookie).toMatchObject({
      type: 'apiKey',
      in: 'cookie',
      name: 'lingo_access_token',
    });
    expect(openApiResponse.body.components.securitySchemes.RefreshTokenCookie).toMatchObject({
      type: 'apiKey',
      in: 'cookie',
      name: 'lingo_refresh_token',
    });
    expect(openApiResponse.body.paths['/healthz']).toBeTruthy();
    expect(openApiResponse.body.paths['/readyz']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/platform/bootstrap']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/auth/me'].get.security).toEqual([
      { AccessTokenCookie: [] },
    ]);
    expect(openApiResponse.body.paths['/api/v1/auth/refresh'].post.security).toEqual([
      { RefreshTokenCookie: [] },
    ]);
    expect(openApiResponse.body.paths['/healthz'].get.security).toBeUndefined();
    expect(
      openApiResponse.body.components.schemas.RegisterRequest.properties.email,
    ).toMatchObject({
      type: 'string',
      format: 'email',
      example: 'learner@example.com',
    });
    expect(docsResponse.status).toBe(200);
    expect(docsResponse.text).toContain('Swagger UI');
    expect(docsResponse.headers['content-security-policy']).toContain(
      "script-src 'self' 'unsafe-inline'",
    );
    expect(docsResponse.headers['content-security-policy']).toContain(
      "style-src 'self' 'unsafe-inline'",
    );
  });

  it('does not mount OpenAPI routes when docs are disabled', async () => {
    const originalOpenApiEnabled = process.env.OPENAPI_ENABLED;
    process.env.OPENAPI_ENABLED = 'false';
    const app = createApp();

    if (originalOpenApiEnabled === undefined) {
      delete process.env.OPENAPI_ENABLED;
    } else {
      process.env.OPENAPI_ENABLED = originalOpenApiEnabled;
    }

    const jsonResponse = await request(app).get('/openapi.json');
    const docsResponse = await request(app).get('/docs');

    expect(jsonResponse.status).toBe(404);
    expect(docsResponse.status).toBe(404);
  });

  it('registers a learner, creates a session, and returns auth cookies', async () => {
    const app = createApp();
    const response = await request(app).post('/api/v1/auth/register').send({
      email: 'Learner@example.com',
      password: 'StrongPass123!',
      displayName: 'Learner One',
    });

    expect(response.status).toBe(200);
    expect(response.body.data.email).toBe('learner@example.com');
    expect(response.body.data.role).toBe('learner');
    expect(response.body.data.isAuthenticated).toBeUndefined();
    expect(response.body.data.recommendedDashboard).toBeUndefined();
    expect(response.body.data.dashboards).toBeUndefined();
    expect(getSetCookieHeaders(response)).toHaveLength(2);
    expect(await UserModel.countDocuments()).toBe(1);
    expect(await SessionModel.countDocuments()).toBe(1);
    expect(await AuditLogModel.countDocuments({ action: 'auth.registration' })).toBe(1);
  });

  it('rejects duplicate email registration', async () => {
    const app = createApp();

    await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });

    const duplicate = await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('conflict');
  });

  it('logs in successfully and rejects invalid credentials safely', async () => {
    const app = createApp();

    await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });

    const success = await request(app).post('/api/v1/auth/login').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });
    const failure = await request(app).post('/api/v1/auth/login').send({
      email: 'learner@example.com',
      password: 'wrong-password',
    });

    expect(success.status).toBe(200);
    expect(success.body.data.email).toBe('learner@example.com');
    expect(success.body.data.recommendedDashboard).toBeUndefined();
    expect(success.body.data.dashboards).toBeUndefined();
    expect(failure.status).toBe(401);
    expect(failure.body.error.message).toBe('Invalid email or password.');
    expect(await AuditLogModel.countDocuments({ action: 'auth.login.success' })).toBe(1);
    expect(await AuditLogModel.countDocuments({ action: 'auth.login.failure' })).toBe(1);
  });

  it('blocks suspended users from logging in', async () => {
    const app = createApp();

    const registration = await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });
    const userId = registration.body.data.id as string;

    await UserModel.findByIdAndUpdate(userId, {
      $set: {
        status: 'suspended',
      },
    });

    const response = await request(app).post('/api/v1/auth/login').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('forbidden');
  });

  it('supports current-user and bootstrap responses with real auth cookies', async () => {
    const app = createApp();
    const registration = await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
      displayName: 'Learner One',
    });
    const cookieHeader = createCookieHeader(getSetCookieHeaders(registration));

    const currentUser = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookieHeader);
    const bootstrap = await request(app)
      .get('/api/v1/platform/bootstrap')
      .set('Cookie', cookieHeader);

    expect(currentUser.status).toBe(200);
    expect(currentUser.body.data.email).toBe('learner@example.com');
    expect(bootstrap.status).toBe(200);
    expect(bootstrap.body.data.isAuthenticated).toBe(true);
    expect(bootstrap.body.data.user.email).toBe('learner@example.com');
    expect(bootstrap.body.data.recommendedDashboard).toBe('/learner');
    expect(bootstrap.body.data.dashboards.learner).toBe('/learner');
  });

  it('rotates refresh tokens in place and rejects stale refresh cookies', async () => {
    const app = createApp();
    const registration = await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });
    const originalCookieHeader = createCookieHeader(getSetCookieHeaders(registration));

    const refreshed = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', originalCookieHeader);
    const staleRefreshAttempt = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', originalCookieHeader);

    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.email).toBe('learner@example.com');
    expect(refreshed.body.data.recommendedDashboard).toBeUndefined();
    expect(refreshed.body.data.dashboards).toBeUndefined();
    expect(getSetCookieHeaders(refreshed)).toHaveLength(2);
    expect(staleRefreshAttempt.status).toBe(401);
  });

  it('revokes sessions on logout and clears cookies', async () => {
    const app = createApp();
    const registration = await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });
    const cookieHeader = createCookieHeader(getSetCookieHeaders(registration));

    const logout = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', cookieHeader);
    const currentUser = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookieHeader);

    expect(logout.status).toBe(200);
    expect(logout.body.data.loggedOut).toBe(true);
    expect(getSetCookieHeaders(logout)).toHaveLength(2);
    expect(currentUser.status).toBe(401);
    expect(await AuditLogModel.countDocuments({ action: 'auth.logout' })).toBe(1);
  });

  it('revokes suspended-user sessions on protected requests', async () => {
    const app = createApp();
    const registration = await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });
    const cookieHeader = createCookieHeader(getSetCookieHeaders(registration));
    const userId = registration.body.data.id as string;

    await UserModel.findByIdAndUpdate(userId, {
      $set: {
        status: 'suspended',
        suspendedAt: new Date(),
      },
    });

    const currentUser = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookieHeader);
    const revokedSession = await SessionModel.findOne();

    expect(currentUser.status).toBe(401);
    expect(revokedSession?.revokeReason).toBe('user_suspended');
  });

  it('creates reset tokens, completes password reset, and revokes prior sessions', async () => {
    const app = createApp();
    const registration = await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });
    const cookieHeader = createCookieHeader(getSetCookieHeaders(registration));
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    const requestReset = await request(app).post('/api/v1/auth/password-reset/request').send({
      email: 'learner@example.com',
    });
    const resetToken = getPasswordResetTokenFromLogs(logSpy);
    const confirmReset = await request(app).post('/api/v1/auth/password-reset/confirm').send({
      token: resetToken,
      newPassword: 'NewStrongPass456!',
    });
    const oldSessionAccess = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookieHeader);
    const oldPasswordLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });
    const newPasswordLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'learner@example.com',
      password: 'NewStrongPass456!',
    });
    const reusedToken = await request(app).post('/api/v1/auth/password-reset/confirm').send({
      token: resetToken,
      newPassword: 'AnotherStrongPass789!',
    });

    expect(requestReset.status).toBe(200);
    expect(resetToken).toBeTruthy();
    expect(await AuthTokenModel.countDocuments()).toBe(1);
    expect(confirmReset.status).toBe(200);
    expect(oldSessionAccess.status).toBe(401);
    expect(oldPasswordLogin.status).toBe(401);
    expect(newPasswordLogin.status).toBe(200);
    expect(reusedToken.status).toBe(400);
    expect(await AuditLogModel.countDocuments({ action: 'auth.password_reset.completed' })).toBe(1);
  });

  it('returns success for password reset requests even when the user does not exist', async () => {
    const app = createApp();
    const response = await request(app).post('/api/v1/auth/password-reset/request').send({
      email: 'missing@example.com',
    });

    expect(response.status).toBe(200);
    expect(response.body.data.accepted).toBe(true);
    expect(await AuthTokenModel.countDocuments()).toBe(0);
  });

  it('rejects expired password reset tokens', async () => {
    const app = createApp();
    await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    await request(app).post('/api/v1/auth/password-reset/request').send({
      email: 'learner@example.com',
    });
    const resetToken = getPasswordResetTokenFromLogs(logSpy);

    await AuthTokenModel.updateOne(
      {
        type: 'password_reset',
      },
      {
        $set: {
          expiresAt: new Date(Date.now() - 1_000),
        },
      },
    );

    const response = await request(app).post('/api/v1/auth/password-reset/confirm').send({
      token: resetToken,
      newPassword: 'NewStrongPass456!',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('validation_error');
  });
});
