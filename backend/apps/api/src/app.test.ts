import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  AuthTokenModel,
  AuditLogModel,
  ExerciseModel,
  ForumPostModel,
  ForumThreadModel,
  LanguageModel,
  LessonModel,
  NotificationModel,
  ProgressModel,
  QuizAttemptModel,
  SessionModel,
  UnitModel,
  UserModel,
  connectDatabase,
  disconnectDatabase,
} from '@lingo/database';
import {
  createCookieHeader,
  getSetCookieHeaders,
  startMongoTestHarness,
  type MongoTestHarness,
} from '@lingo/testing';

import { createApp } from './app.js';

const originalEnv = { ...process.env };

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
    ExerciseModel.deleteMany({}),
    LanguageModel.deleteMany({}),
    LessonModel.deleteMany({}),
    ForumPostModel.deleteMany({}),
    ForumThreadModel.deleteMany({}),
    NotificationModel.deleteMany({}),
    ProgressModel.deleteMany({}),
    QuizAttemptModel.deleteMany({}),
    SessionModel.deleteMany({}),
    UnitModel.deleteMany({}),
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

async function createSignedInUser(app: ReturnType<typeof createApp>, input: {
  email: string;
  role?: 'learner' | 'content_manager' | 'system_admin';
}) {
  const registration = await request(app).post('/api/v1/auth/register').send({
    email: input.email,
    password: 'StrongPass123!',
  });
  const userId = registration.body.data.id as string;

  if (input.role && input.role !== 'learner') {
    await UserModel.findByIdAndUpdate(userId, {
      $set: {
        role: input.role,
      },
    });
  }

  return {
    userId,
    cookieHeader: createCookieHeader(getSetCookieHeaders(registration)),
  };
}

const beginnerLevel = [{ code: 'beginner', label: 'Beginner', order: 0 }];

async function waitForCount(
  getCount: () => Promise<number>,
  expectedCount: number,
) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < 1_000) {
    const count = await getCount();

    if (count === expectedCount) {
      return count;
    }

    await new Promise((resolve) => {
      setTimeout(resolve, 25);
    });
  }

  return getCount();
}

describe('createApp', () => {
  let mongoHarness: MongoTestHarness | undefined;

  beforeAll(async () => {
    mongoHarness = await startMongoTestHarness('lingo_api_test');
    applyTestEnv(mongoHarness.uri);
    await connectDatabase(mongoHarness.uri);

    await Promise.all([
      UserModel.init(),
      LanguageModel.init(),
      UnitModel.init(),
      LessonModel.init(),
      ForumThreadModel.init(),
      ForumPostModel.init(),
      NotificationModel.init(),
      ProgressModel.init(),
      QuizAttemptModel.init(),
      ExerciseModel.init(),
      SessionModel.init(),
      AuthTokenModel.init(),
      AuditLogModel.init(),
    ]);
    await Promise.all([
      UserModel.syncIndexes(),
      LanguageModel.syncIndexes(),
      UnitModel.syncIndexes(),
      LessonModel.syncIndexes(),
      ForumThreadModel.syncIndexes(),
      ForumPostModel.syncIndexes(),
      NotificationModel.syncIndexes(),
      ProgressModel.syncIndexes(),
      QuizAttemptModel.syncIndexes(),
      ExerciseModel.syncIndexes(),
      SessionModel.syncIndexes(),
      AuthTokenModel.syncIndexes(),
      AuditLogModel.syncIndexes(),
    ]);
  }, 180_000);

  beforeEach(async () => {
    vi.restoreAllMocks();
    await clearCollections();
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoHarness) {
      await mongoHarness.stop();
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
    const docsResponse = await request(app).get('/docs/');

    expect(openApiResponse.status).toBe(200);
    expect(openApiResponse.body.info.title).toBe('Lingo-Abyssinia API');
    expect(openApiResponse.body.info.version).toBe('v1');
    expect(openApiResponse.body.tags.map((tag: { name: string }) => tag.name)).toEqual([
      'System',
      'Platform',
      'Auth',
      'Admin',
      'Community',
      'Content',
      'Learning',
      'Notifications',
      'Reports',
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
    expect(openApiResponse.body.paths['/api/v1/auth/profile']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/auth/password/change']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/auth/sessions']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/auth/sessions/others']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/auth/sessions/{sessionId}']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/admin/users']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/admin/users/{userId}']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/admin/users/{userId}/suspend']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/admin/users/{userId}/reactivate']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/community/threads']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/community/threads/{threadId}']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/community/threads/{threadId}/posts']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/community/threads/{threadId}/moderation']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/community/posts/{postId}/moderation']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/content/languages']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/content/units']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/content/languages/{languageId}/units/reorder']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/content/lessons']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/content/lessons/{lessonId}']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/content/units/{unitId}/lessons/reorder']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/content/exercises']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/content/exercises/{exerciseId}']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/content/lessons/{lessonId}/exercises/reorder']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/content/lessons/{lessonId}/performance']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/content/exercises/{exerciseId}/performance']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/learning/languages']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/learning/languages/{languageId}']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/learning/languages/{languageId}/select']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/learning/languages/{languageId}/units']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/learning/units/{unitId}/lessons']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/learning/lessons/{lessonId}']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/learning/lessons/{lessonId}/runtime']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/learning/lessons/{lessonId}/attempts']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/learning/lessons/{lessonId}/exercises']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/learning/exercises/{exerciseId}/attempts']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/learning/attempts']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/learning/attempts/{attemptId}/submit']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/learning/attempts/{attemptId}/abandon']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/learning/attempts/{attemptId}/result']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/learning/attempts/{attemptId}']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/learning/search']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/notifications']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/notifications/unread-count']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/notifications/read-all']).toBeTruthy();
    expect(openApiResponse.body.paths['/api/v1/notifications/{notificationId}/read']).toBeTruthy();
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
    expect(docsResponse.text).toContain('<div id="swagger-ui"></div>');
    expect(docsResponse.text).toContain('<title>Lingo-Abyssinia API Docs</title>');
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

  it('returns and updates authenticated profile details', async () => {
    const app = createApp();
    const registration = await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
      displayName: 'Learner One',
    });
    const language = await LanguageModel.create({
      name: 'Amharic',
      slug: 'amharic',
      script: 'Ethiopic',
      status: 'active',
      proficiencyLevels: [
        {
          code: 'beginner',
          label: 'Beginner',
          order: 1,
        },
      ],
    });
    const cookieHeader = createCookieHeader(getSetCookieHeaders(registration));

    const profile = await request(app)
      .get('/api/v1/auth/profile')
      .set('Cookie', cookieHeader);
    const update = await request(app)
      .patch('/api/v1/auth/profile')
      .set('Cookie', cookieHeader)
      .send({
        displayName: 'Learner Updated',
        avatarUrl: 'https://cdn.example.com/avatar.png',
        avatarAltText: 'Learner Updated profile photo',
        bio: 'Learning Amharic.',
        preferredLanguageId: String(language._id),
        dailyLearningGoalMinutes: 25,
        timezone: 'Africa/Addis_Ababa',
      });
    const user = await UserModel.findOne({ email: 'learner@example.com' }).lean();

    expect(profile.status).toBe(200);
    expect(profile.body.data.email).toBe('learner@example.com');
    expect(profile.body.data.preferences).toEqual({
      preferredLanguageId: null,
      dailyLearningGoalMinutes: null,
      timezone: null,
    });
    expect(update.status).toBe(200);
    expect(update.body.data.displayName).toBe('Learner Updated');
    expect(update.body.data.avatar).toEqual({
      url: 'https://cdn.example.com/avatar.png',
      altText: 'Learner Updated profile photo',
    });
    expect(update.body.data.bio).toBe('Learning Amharic.');
    expect(update.body.data.preferences.preferredLanguageId).toBe(String(language._id));
    expect(update.body.data.preferences.dailyLearningGoalMinutes).toBe(25);
    expect(user?.displayName).toBe('Learner Updated');
    expect(user?.bio).toBe('Learning Amharic.');
    expect(await AuditLogModel.countDocuments({ action: 'account.profile.updated' })).toBe(1);
  });

  it('rejects invalid profile updates', async () => {
    const app = createApp();
    const registration = await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });
    const cookieHeader = createCookieHeader(getSetCookieHeaders(registration));

    const response = await request(app)
      .patch('/api/v1/auth/profile')
      .set('Cookie', cookieHeader)
      .send({
        avatarUrl: 'not-a-url',
      });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('validation_error');
  });

  it('rejects unavailable preferred languages on profile updates', async () => {
    const app = createApp();
    const registration = await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });
    const language = await LanguageModel.create({
      name: 'Inactive Amharic',
      slug: 'inactive-amharic',
      script: 'Ethiopic',
      status: 'inactive',
      proficiencyLevels: [
        {
          code: 'beginner',
          label: 'Beginner',
          order: 1,
        },
      ],
    });
    const cookieHeader = createCookieHeader(getSetCookieHeaders(registration));

    const response = await request(app)
      .patch('/api/v1/auth/profile')
      .set('Cookie', cookieHeader)
      .send({
        preferredLanguageId: String(language._id),
      });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('validation_error');
  });

  it('allows content managers to manage languages and units with lifecycle and reorder flows', async () => {
    const app = createApp();
    const manager = await createSignedInUser(app, {
      email: 'manager@example.com',
      role: 'content_manager',
    });
    const learner = await createSignedInUser(app, {
      email: 'learner@example.com',
    });

    const forbidden = await request(app)
      .get('/api/v1/content/languages')
      .set('Cookie', learner.cookieHeader);
    const createdLanguage = await request(app)
      .post('/api/v1/content/languages')
      .set('Cookie', manager.cookieHeader)
      .send({
        name: 'Amharic',
        slug: 'amharic',
        nativeName: 'Amarigna',
        script: 'Ethiopic',
        summary: 'Foundational Amharic learning.',
        proficiencyLevels: beginnerLevel,
      });
    const languageId = createdLanguage.body.data.id as string;
    const publishedLanguage = await request(app)
      .post(`/api/v1/content/languages/${languageId}/publish`)
      .set('Cookie', manager.cookieHeader);
    const firstUnit = await request(app)
      .post('/api/v1/content/units')
      .set('Cookie', manager.cookieHeader)
      .send({
        languageId,
        title: 'Greetings',
        slug: 'greetings',
        summary: 'Common greetings.',
        order: 0,
      });
    const secondUnit = await request(app)
      .post('/api/v1/content/units')
      .set('Cookie', manager.cookieHeader)
      .send({
        languageId,
        title: 'Introductions',
        slug: 'introductions',
        order: 1,
      });
    const firstUnitId = firstUnit.body.data.id as string;
    const secondUnitId = secondUnit.body.data.id as string;
    const publishedUnit = await request(app)
      .post(`/api/v1/content/units/${firstUnitId}/publish`)
      .set('Cookie', manager.cookieHeader);
    const listedUnits = await request(app)
      .get(`/api/v1/content/units?languageId=${languageId}&publishState=published`)
      .set('Cookie', manager.cookieHeader);
    const reordered = await request(app)
      .post(`/api/v1/content/languages/${languageId}/units/reorder`)
      .set('Cookie', manager.cookieHeader)
      .send({
        items: [
          { id: secondUnitId, order: 0 },
          { id: firstUnitId, order: 1 },
        ],
      });
    const duplicateReorder = await request(app)
      .post(`/api/v1/content/languages/${languageId}/units/reorder`)
      .set('Cookie', manager.cookieHeader)
      .send({
        items: [
          { id: secondUnitId, order: 0 },
          { id: firstUnitId, order: 0 },
        ],
      });
    const unpublishedUnit = await request(app)
      .post(`/api/v1/content/units/${firstUnitId}/unpublish`)
      .set('Cookie', manager.cookieHeader);
    const archivedUnit = await request(app)
      .post(`/api/v1/content/units/${secondUnitId}/archive`)
      .set('Cookie', manager.cookieHeader);
    const unpublishedLanguage = await request(app)
      .post(`/api/v1/content/languages/${languageId}/unpublish`)
      .set('Cookie', manager.cookieHeader);

    expect(forbidden.status).toBe(403);
    expect(createdLanguage.status).toBe(201);
    expect(createdLanguage.body.data.status).toBe('inactive');
    expect(publishedLanguage.status).toBe(200);
    expect(publishedLanguage.body.data.status).toBe('active');
    expect(firstUnit.status).toBe(201);
    expect(secondUnit.status).toBe(201);
    expect(publishedUnit.status).toBe(200);
    expect(listedUnits.status).toBe(200);
    expect(listedUnits.body.data.items).toHaveLength(1);
    expect(reordered.status).toBe(200);
    expect(reordered.body.data.items.map((unit: { id: string }) => unit.id)).toEqual([
      secondUnitId,
      firstUnitId,
    ]);
    expect(duplicateReorder.status).toBe(400);
    expect(unpublishedUnit.status).toBe(200);
    expect(unpublishedUnit.body.data.publishState).toBe('draft');
    expect(archivedUnit.status).toBe(200);
    expect(archivedUnit.body.data.publishState).toBe('archived');
    expect(unpublishedLanguage.status).toBe(200);
    expect(unpublishedLanguage.body.data.status).toBe('inactive');
    expect(await AuditLogModel.countDocuments({ action: /^content\.(language|unit|units)\./ })).toBe(
      9,
    );
  });

  it('allows content managers to manage lessons with media blocks, parent validation, and reorder flows', async () => {
    const app = createApp();
    const manager = await createSignedInUser(app, {
      email: 'manager@example.com',
      role: 'content_manager',
    });
    const learner = await createSignedInUser(app, {
      email: 'learner@example.com',
    });
    const language = await LanguageModel.create({
      name: 'Amharic',
      slug: 'amharic',
      nativeName: 'Amarigna',
      script: 'Ethiopic',
      proficiencyLevels: beginnerLevel,
      status: 'active',
    });
    const draftUnit = await UnitModel.create({
      languageId: language._id,
      title: 'Draft Unit',
      slug: 'draft-unit',
      order: 0,
      publishState: 'draft',
    });
    const publishedUnit = await UnitModel.create({
      languageId: language._id,
      title: 'Greetings',
      slug: 'greetings',
      order: 1,
      publishState: 'published',
    });

    const forbidden = await request(app)
      .get('/api/v1/content/lessons')
      .set('Cookie', learner.cookieHeader);
    const invalidPublishedLesson = await request(app)
      .post('/api/v1/content/lessons')
      .set('Cookie', manager.cookieHeader)
      .send({
        languageId: String(language._id),
        unitId: String(draftUnit._id),
        title: 'Blocked Publish',
        slug: 'blocked-publish',
        order: 0,
        publishState: 'published',
      });
    const firstLesson = await request(app)
      .post('/api/v1/content/lessons')
      .set('Cookie', manager.cookieHeader)
      .send({
        languageId: String(language._id),
        unitId: String(publishedUnit._id),
        title: 'Morning Greetings',
        slug: 'morning-greetings',
        summary: 'Practice morning greetings.',
        order: 0,
        contentBlocks: [
          { type: 'text', heading: 'Pattern', body: 'Use Selam as a greeting.' },
          {
            type: 'example',
            heading: 'Script',
            body: 'Selam - greeting',
          },
          {
            type: 'media',
            heading: 'Pronunciation',
            media: {
              type: 'audio',
              url: 'https://cdn.example.com/audio/selam.mp3',
              mimeType: 'audio/mpeg',
              durationSeconds: 3,
              caption: 'Listen and repeat.',
            },
          },
          {
            type: 'media',
            heading: 'Visual aid',
            media: {
              type: 'image',
              url: 'https://cdn.example.com/images/selam.png',
              mimeType: 'image/png',
              width: 800,
              height: 600,
              altText: 'A greeting card with Ethiopic script.',
            },
          },
        ],
      });
    const secondLesson = await request(app)
      .post('/api/v1/content/lessons')
      .set('Cookie', manager.cookieHeader)
      .send({
        languageId: String(language._id),
        unitId: String(publishedUnit._id),
        title: 'Introductions',
        slug: 'introductions',
        order: 1,
      });
    const firstLessonId = firstLesson.body.data.id as string;
    const secondLessonId = secondLesson.body.data.id as string;
    const listed = await request(app)
      .get(`/api/v1/content/lessons?unitId=${String(publishedUnit._id)}`)
      .set('Cookie', manager.cookieHeader);
    const detail = await request(app)
      .get(`/api/v1/content/lessons/${firstLessonId}`)
      .set('Cookie', manager.cookieHeader);
    const published = await request(app)
      .post(`/api/v1/content/lessons/${firstLessonId}/publish`)
      .set('Cookie', manager.cookieHeader);
    const unpublished = await request(app)
      .post(`/api/v1/content/lessons/${firstLessonId}/unpublish`)
      .set('Cookie', manager.cookieHeader);
    const reordered = await request(app)
      .post(`/api/v1/content/units/${String(publishedUnit._id)}/lessons/reorder`)
      .set('Cookie', manager.cookieHeader)
      .send({
        items: [
          { id: secondLessonId, order: 0 },
          { id: firstLessonId, order: 1 },
        ],
      });
    const archived = await request(app)
      .post(`/api/v1/content/lessons/${secondLessonId}/archive`)
      .set('Cookie', manager.cookieHeader);

    expect(forbidden.status).toBe(403);
    expect(invalidPublishedLesson.status).toBe(400);
    expect(firstLesson.status).toBe(201);
    expect(firstLesson.body.data.contentBlocks).toHaveLength(4);
    expect(secondLesson.status).toBe(201);
    expect(listed.status).toBe(200);
    expect(listed.body.data.items).toHaveLength(2);
    expect(listed.body.data.items[0].contentBlocks).toBeUndefined();
    expect(detail.status).toBe(200);
    expect(detail.body.data.contentBlocks).toHaveLength(4);
    expect(published.status).toBe(200);
    expect(published.body.data.publishState).toBe('published');
    expect(unpublished.status).toBe(200);
    expect(unpublished.body.data.publishState).toBe('draft');
    expect(reordered.status).toBe(200);
    expect(reordered.body.data.items.map((lesson: { id: string }) => lesson.id)).toEqual([
      secondLessonId,
      firstLessonId,
    ]);
    expect(archived.status).toBe(200);
    expect(archived.body.data.publishState).toBe('archived');
    expect(await AuditLogModel.countDocuments({ action: /^content\.lesson/ })).toBe(6);
  });

  it('allows content managers to manage lesson exercises without running assessment logic', async () => {
    const app = createApp();
    const manager = await createSignedInUser(app, {
      email: 'manager@example.com',
      role: 'content_manager',
    });
    const learner = await createSignedInUser(app, {
      email: 'learner@example.com',
    });
    const language = await LanguageModel.create({
      name: 'Amharic',
      slug: 'amharic',
      nativeName: 'Amarigna',
      script: 'Ethiopic',
      proficiencyLevels: beginnerLevel,
      status: 'active',
    });
    const unit = await UnitModel.create({
      languageId: language._id,
      title: 'Greetings',
      slug: 'greetings',
      order: 0,
      publishState: 'published',
    });
    const draftLesson = await LessonModel.create({
      languageId: language._id,
      unitId: unit._id,
      title: 'Draft Lesson',
      slug: 'draft-lesson',
      order: 0,
      publishState: 'draft',
    });
    const lesson = await LessonModel.create({
      languageId: language._id,
      unitId: unit._id,
      title: 'Morning Greetings',
      slug: 'morning-greetings',
      order: 1,
      publishState: 'published',
    });

    const forbidden = await request(app)
      .get('/api/v1/content/exercises')
      .set('Cookie', learner.cookieHeader);
    const invalidPublishedExercise = await request(app)
      .post('/api/v1/content/exercises')
      .set('Cookie', manager.cookieHeader)
      .send({
        lessonId: String(draftLesson._id),
        type: 'multiple_choice',
        order: 0,
        publishState: 'published',
        prompt: { text: 'Choose the greeting.' },
        options: [{ id: 'a', label: 'Selam' }],
        scoring: { maxScore: 1, correctOptionIds: ['a'] },
      });
    const firstExercise = await request(app)
      .post('/api/v1/content/exercises')
      .set('Cookie', manager.cookieHeader)
      .send({
        lessonId: String(lesson._id),
        type: 'multiple_choice',
        order: 0,
        prompt: { text: 'Choose the greeting.' },
        options: [
          { id: 'a', label: 'Selam' },
          { id: 'b', label: 'Ciao' },
        ],
        scoring: { maxScore: 1, correctOptionIds: ['a'] },
        explanation: 'Selam is a common greeting.',
      });
    const secondExercise = await request(app)
      .post('/api/v1/content/exercises')
      .set('Cookie', manager.cookieHeader)
      .send({
        lessonId: String(lesson._id),
        type: 'listening',
        order: 1,
        prompt: {
          text: 'Listen and identify the word.',
          media: {
            type: 'audio',
            url: 'https://cdn.example.com/audio/selam.mp3',
            mimeType: 'audio/mpeg',
            durationSeconds: 3,
          },
        },
        options: [{ id: 'a', label: 'Selam' }],
        scoring: { maxScore: 1, correctOptionIds: ['a'] },
      });
    const firstExerciseId = firstExercise.body.data.id as string;
    const secondExerciseId = secondExercise.body.data.id as string;
    const listed = await request(app)
      .get(`/api/v1/content/exercises?lessonId=${String(lesson._id)}`)
      .set('Cookie', manager.cookieHeader);
    const detail = await request(app)
      .get(`/api/v1/content/exercises/${firstExerciseId}`)
      .set('Cookie', manager.cookieHeader);
    const updated = await request(app)
      .patch(`/api/v1/content/exercises/${firstExerciseId}`)
      .set('Cookie', manager.cookieHeader)
      .send({
        explanation: 'Selam is the expected greeting answer.',
      });
    const published = await request(app)
      .post(`/api/v1/content/exercises/${firstExerciseId}/publish`)
      .set('Cookie', manager.cookieHeader);
    const unpublished = await request(app)
      .post(`/api/v1/content/exercises/${firstExerciseId}/unpublish`)
      .set('Cookie', manager.cookieHeader);
    const reordered = await request(app)
      .post(`/api/v1/content/lessons/${String(lesson._id)}/exercises/reorder`)
      .set('Cookie', manager.cookieHeader)
      .send({
        items: [
          { id: secondExerciseId, order: 0 },
          { id: firstExerciseId, order: 1 },
        ],
      });
    const archived = await request(app)
      .post(`/api/v1/content/exercises/${secondExerciseId}/archive`)
      .set('Cookie', manager.cookieHeader);

    expect(forbidden.status).toBe(403);
    expect(invalidPublishedExercise.status).toBe(400);
    expect(firstExercise.status).toBe(201);
    expect(firstExercise.body.data.scoring.correctOptionIds).toEqual(['a']);
    expect(secondExercise.status).toBe(201);
    expect(listed.status).toBe(200);
    expect(listed.body.data.items).toHaveLength(2);
    expect(detail.status).toBe(200);
    expect(detail.body.data.prompt.text).toBe('Choose the greeting.');
    expect(updated.status).toBe(200);
    expect(updated.body.data.explanation).toBe('Selam is the expected greeting answer.');
    expect(published.status).toBe(200);
    expect(published.body.data.publishState).toBe('published');
    expect(unpublished.status).toBe(200);
    expect(unpublished.body.data.publishState).toBe('draft');
    expect(reordered.status).toBe(200);
    expect(reordered.body.data.items.map((exercise: { id: string }) => exercise.id)).toEqual([
      secondExerciseId,
      firstExerciseId,
    ]);
    expect(archived.status).toBe(200);
    expect(archived.body.data.publishState).toBe('archived');
    expect(await AuditLogModel.countDocuments({ action: /^content\.exercise/ })).toBe(7);
  });

  it('exposes only published curriculum through learner discovery routes', async () => {
    const app = createApp();
    const learner = await createSignedInUser(app, {
      email: 'learner@example.com',
    });
    const otherLearner = await createSignedInUser(app, {
      email: 'other-learner@example.com',
    });
    const manager = await createSignedInUser(app, {
      email: 'manager@example.com',
      role: 'content_manager',
    });
    const admin = await createSignedInUser(app, {
      email: 'admin@example.com',
      role: 'system_admin',
    });
    const activeLanguage = await LanguageModel.create({
      name: 'Amharic',
      slug: 'amharic',
      nativeName: 'Amarigna',
      summary: 'Learn Amharic basics.',
      description: 'Beginner Amharic curriculum.',
      script: 'Ethiopic',
      proficiencyLevels: beginnerLevel,
      status: 'active',
    });
    const inactiveLanguage = await LanguageModel.create({
      name: 'Tigrinya',
      slug: 'tigrinya',
      script: 'Ethiopic',
      proficiencyLevels: beginnerLevel,
      status: 'inactive',
    });
    const publishedUnit = await UnitModel.create({
      languageId: activeLanguage._id,
      title: 'Greetings',
      slug: 'greetings',
      summary: 'Greeting phrases.',
      order: 0,
      publishState: 'published',
    });
    const draftUnit = await UnitModel.create({
      languageId: activeLanguage._id,
      title: 'Draft Unit',
      slug: 'draft-unit',
      order: 1,
      publishState: 'draft',
    });
    const visibleLesson = await LessonModel.create({
      languageId: activeLanguage._id,
      unitId: publishedUnit._id,
      title: 'Morning Greetings',
      slug: 'morning-greetings',
      summary: 'Practice morning greetings.',
      order: 0,
      publishState: 'published',
      contentBlocks: [
        { type: 'text', heading: 'Pattern', body: 'Use Selam as a greeting.' },
      ],
    });
    const draftLesson = await LessonModel.create({
      languageId: activeLanguage._id,
      unitId: publishedUnit._id,
      title: 'Draft Lesson',
      slug: 'draft-lesson',
      order: 1,
      publishState: 'draft',
    });
    const emptyLesson = await LessonModel.create({
      languageId: activeLanguage._id,
      unitId: publishedUnit._id,
      title: 'No Exercise Lesson',
      slug: 'no-exercise-lesson',
      order: 2,
      publishState: 'published',
    });
    const orphanedLesson = await LessonModel.create({
      languageId: activeLanguage._id,
      unitId: draftUnit._id,
      title: 'Hidden Parent Lesson',
      slug: 'hidden-parent-lesson',
      order: 0,
      publishState: 'published',
    });
    const visibleExercise = await ExerciseModel.create({
      lessonId: visibleLesson._id,
      type: 'multiple_choice',
      order: 0,
      publishState: 'published',
      prompt: { text: 'Choose the greeting.' },
      options: [
        { id: 'a', label: 'Selam' },
        { id: 'b', label: 'Ciao' },
      ],
      scoring: { maxScore: 1, correctOptionIds: ['a'] },
      explanation: 'Selam is a common greeting.',
    });
    const draftExercise = await ExerciseModel.create({
      lessonId: visibleLesson._id,
      type: 'multiple_choice',
      order: 1,
      publishState: 'draft',
      prompt: { text: 'Hidden draft exercise.' },
      options: [{ id: 'a', label: 'Hidden' }],
      scoring: { maxScore: 1, correctOptionIds: ['a'] },
    });

    const forbiddenForStaff = await request(app)
      .get('/api/v1/learning/languages')
      .set('Cookie', manager.cookieHeader);
    const forbiddenStaffAttempt = await request(app)
      .post(`/api/v1/learning/lessons/${String(visibleLesson._id)}/attempts`)
      .set('Cookie', manager.cookieHeader)
      .send({});
    const anonymousAttempt = await request(app)
      .post(`/api/v1/learning/lessons/${String(visibleLesson._id)}/attempts`)
      .send({});
    const invalidQuery = await request(app)
      .get('/api/v1/learning/languages?publishState=draft')
      .set('Cookie', learner.cookieHeader);
    const languages = await request(app)
      .get('/api/v1/learning/languages')
      .set('Cookie', learner.cookieHeader);
    const languageDetail = await request(app)
      .get(`/api/v1/learning/languages/${String(activeLanguage._id)}`)
      .set('Cookie', learner.cookieHeader);
    const inactiveLanguageDetail = await request(app)
      .get(`/api/v1/learning/languages/${String(inactiveLanguage._id)}`)
      .set('Cookie', learner.cookieHeader);
    const selectedLanguage = await request(app)
      .post(`/api/v1/learning/languages/${String(activeLanguage._id)}/select`)
      .set('Cookie', learner.cookieHeader);
    const units = await request(app)
      .get(`/api/v1/learning/languages/${String(activeLanguage._id)}/units`)
      .set('Cookie', learner.cookieHeader);
    const lessons = await request(app)
      .get(`/api/v1/learning/units/${String(publishedUnit._id)}/lessons`)
      .set('Cookie', learner.cookieHeader);
    const draftUnitLessons = await request(app)
      .get(`/api/v1/learning/units/${String(draftUnit._id)}/lessons`)
      .set('Cookie', learner.cookieHeader);
    const lessonDetail = await request(app)
      .get(`/api/v1/learning/lessons/${String(visibleLesson._id)}`)
      .set('Cookie', learner.cookieHeader);
    const draftLessonDetail = await request(app)
      .get(`/api/v1/learning/lessons/${String(draftLesson._id)}`)
      .set('Cookie', learner.cookieHeader);
    const orphanedLessonDetail = await request(app)
      .get(`/api/v1/learning/lessons/${String(orphanedLesson._id)}`)
      .set('Cookie', learner.cookieHeader);
    const exercises = await request(app)
      .get(`/api/v1/learning/lessons/${String(visibleLesson._id)}/exercises`)
      .set('Cookie', learner.cookieHeader);
    const runtimeBeforeAttempt = await request(app)
      .get(`/api/v1/learning/lessons/${String(visibleLesson._id)}/runtime`)
      .set('Cookie', learner.cookieHeader);
    const startedLessonAttempt = await request(app)
      .post(`/api/v1/learning/lessons/${String(visibleLesson._id)}/attempts`)
      .set('Cookie', learner.cookieHeader)
      .send({});
    const repeatedLessonAttempt = await request(app)
      .post(`/api/v1/learning/lessons/${String(visibleLesson._id)}/attempts`)
      .set('Cookie', learner.cookieHeader)
      .send({});
    const duplicateExerciseSubsetAttempt = await request(app)
      .post(`/api/v1/learning/lessons/${String(visibleLesson._id)}/attempts`)
      .set('Cookie', learner.cookieHeader)
      .send({ exerciseIds: [String(visibleExercise._id), String(visibleExercise._id)] });
    const draftExerciseSubsetAttempt = await request(app)
      .post(`/api/v1/learning/lessons/${String(visibleLesson._id)}/attempts`)
      .set('Cookie', learner.cookieHeader)
      .send({ exerciseIds: [String(draftExercise._id)] });
    const emptyLessonAttempt = await request(app)
      .post(`/api/v1/learning/lessons/${String(emptyLesson._id)}/attempts`)
      .set('Cookie', learner.cookieHeader)
      .send({});
    const fetchedAttempt = await request(app)
      .get(`/api/v1/learning/attempts/${startedLessonAttempt.body.data.id}`)
      .set('Cookie', learner.cookieHeader);
    const otherLearnerFetchedAttempt = await request(app)
      .get(`/api/v1/learning/attempts/${startedLessonAttempt.body.data.id}`)
      .set('Cookie', otherLearner.cookieHeader);
    const runtimeAfterAttempt = await request(app)
      .get(`/api/v1/learning/lessons/${String(visibleLesson._id)}/runtime`)
      .set('Cookie', learner.cookieHeader);
    const exerciseAttemptWithActiveLessonAttempt = await request(app)
      .post(`/api/v1/learning/exercises/${String(visibleExercise._id)}/attempts`)
      .set('Cookie', learner.cookieHeader);
    const draftExerciseAttempt = await request(app)
      .post(`/api/v1/learning/exercises/${String(draftExercise._id)}/attempts`)
      .set('Cookie', learner.cookieHeader);
    const invalidAttemptSubmission = await request(app)
      .post(`/api/v1/learning/attempts/${startedLessonAttempt.body.data.id}/submit`)
      .set('Cookie', learner.cookieHeader)
      .send({
        answers: [
          {
            type: 'multiple_choice',
            exerciseId: String(draftExercise._id),
            selectedOptionIds: ['a'],
          },
        ],
      });
    const clientScoredSubmission = await request(app)
      .post(`/api/v1/learning/attempts/${startedLessonAttempt.body.data.id}/submit`)
      .set('Cookie', learner.cookieHeader)
      .send({
        scoreSummary: {
          score: 999,
          maxScore: 999,
          percentage: 100,
          passed: true,
        },
        answers: [
          {
            type: 'multiple_choice',
            exerciseId: String(visibleExercise._id),
            selectedOptionIds: ['a'],
          },
        ],
      });
    const submittedAttempt = await request(app)
      .post(`/api/v1/learning/attempts/${startedLessonAttempt.body.data.id}/submit`)
      .set('Cookie', learner.cookieHeader)
      .send({
        answers: [
          {
            type: 'multiple_choice',
            exerciseId: String(visibleExercise._id),
            selectedOptionIds: ['a'],
          },
        ],
      });
    const duplicateSubmission = await request(app)
      .post(`/api/v1/learning/attempts/${startedLessonAttempt.body.data.id}/submit`)
      .set('Cookie', learner.cookieHeader)
      .send({
        answers: [
          {
            type: 'multiple_choice',
            exerciseId: String(visibleExercise._id),
            selectedOptionIds: ['a'],
          },
        ],
      });
    const otherLearnerSubmission = await request(app)
      .post(`/api/v1/learning/attempts/${startedLessonAttempt.body.data.id}/submit`)
      .set('Cookie', otherLearner.cookieHeader)
      .send({
        answers: [
          {
            type: 'multiple_choice',
            exerciseId: String(visibleExercise._id),
            selectedOptionIds: ['a'],
          },
        ],
      });
    const attemptResult = await request(app)
      .get(`/api/v1/learning/attempts/${startedLessonAttempt.body.data.id}/result`)
      .set('Cookie', learner.cookieHeader);
    const attemptHistory = await request(app)
      .get('/api/v1/learning/attempts?status=scored')
      .set('Cookie', learner.cookieHeader);
    const lessonAttemptHistory = await request(app)
      .get(`/api/v1/learning/lessons/${String(visibleLesson._id)}/attempts`)
      .set('Cookie', learner.cookieHeader);
    const retryAttempt = await request(app)
      .post(`/api/v1/learning/lessons/${String(visibleLesson._id)}/attempts`)
      .set('Cookie', learner.cookieHeader)
      .send({});
    const abandonedRetry = await request(app)
      .post(`/api/v1/learning/attempts/${retryAttempt.body.data.id}/abandon`)
      .set('Cookie', learner.cookieHeader);
    const duplicateAbandon = await request(app)
      .post(`/api/v1/learning/attempts/${retryAttempt.body.data.id}/abandon`)
      .set('Cookie', learner.cookieHeader);
    const otherLearnerAbandon = await request(app)
      .post(`/api/v1/learning/attempts/${retryAttempt.body.data.id}/abandon`)
      .set('Cookie', otherLearner.cookieHeader);
    const thirdAttempt = await request(app)
      .post(`/api/v1/learning/lessons/${String(visibleLesson._id)}/attempts`)
      .set('Cookie', learner.cookieHeader)
      .send({});
    const failedSubmittedAttempt = await request(app)
      .post(`/api/v1/learning/attempts/${thirdAttempt.body.data.id}/submit`)
      .set('Cookie', learner.cookieHeader)
      .send({
        answers: [
          {
            type: 'multiple_choice',
            exerciseId: String(visibleExercise._id),
            selectedOptionIds: ['b'],
          },
        ],
      });
    const expandedAttemptHistory = await request(app)
      .get(`/api/v1/learning/lessons/${String(visibleLesson._id)}/attempts`)
      .set('Cookie', learner.cookieHeader);
    const learnerLessonPerformance = await request(app)
      .get(`/api/v1/content/lessons/${String(visibleLesson._id)}/performance`)
      .set('Cookie', learner.cookieHeader);
    const lessonPerformance = await request(app)
      .get(`/api/v1/content/lessons/${String(visibleLesson._id)}/performance`)
      .set('Cookie', manager.cookieHeader);
    const adminLessonPerformance = await request(app)
      .get(`/api/v1/content/lessons/${String(visibleLesson._id)}/performance`)
      .set('Cookie', admin.cookieHeader);
    const exercisePerformance = await request(app)
      .get(`/api/v1/content/exercises/${String(visibleExercise._id)}/performance`)
      .set('Cookie', manager.cookieHeader);
    const search = await request(app)
      .get('/api/v1/learning/search?search=Morning')
      .set('Cookie', learner.cookieHeader);

    expect(forbiddenForStaff.status).toBe(403);
    expect(forbiddenStaffAttempt.status).toBe(403);
    expect(anonymousAttempt.status).toBe(401);
    expect(invalidQuery.status).toBe(400);
    expect(languages.status).toBe(200);
    expect(languages.body.data.items).toHaveLength(1);
    expect(languages.body.data.items[0].status).toBeUndefined();
    expect(languageDetail.status).toBe(200);
    expect(languageDetail.body.data.description).toBe('Beginner Amharic curriculum.');
    expect(languageDetail.body.data.status).toBeUndefined();
    expect(inactiveLanguageDetail.status).toBe(404);
    expect(selectedLanguage.status).toBe(200);
    expect(selectedLanguage.body.data.preferences.preferredLanguageId).toBe(String(activeLanguage._id));
    expect(units.status).toBe(200);
    expect(units.body.data.items).toHaveLength(1);
    expect(units.body.data.items[0].publishState).toBeUndefined();
    expect(lessons.status).toBe(200);
    expect(lessons.body.data.items).toHaveLength(2);
    expect(lessons.body.data.items.map((lesson: { id: string }) => lesson.id)).toEqual(
      expect.arrayContaining([String(visibleLesson._id), String(emptyLesson._id)]),
    );
    expect(lessons.body.data.items[0].contentBlocks).toBeUndefined();
    expect(draftUnitLessons.status).toBe(404);
    expect(lessonDetail.status).toBe(200);
    expect(lessonDetail.body.data.contentBlocks).toHaveLength(1);
    expect(lessonDetail.body.data.publishState).toBeUndefined();
    expect(draftLessonDetail.status).toBe(404);
    expect(orphanedLessonDetail.status).toBe(404);
    expect(exercises.status).toBe(200);
    expect(exercises.body.data.items).toHaveLength(1);
    expect(exercises.body.data.items[0].scoring).toBeUndefined();
    expect(exercises.body.data.items[0].publishState).toBeUndefined();
    expect(runtimeBeforeAttempt.status).toBe(200);
    expect(runtimeBeforeAttempt.body.data.exercises).toHaveLength(1);
    expect(runtimeBeforeAttempt.body.data.exercises[0].scoring).toBeUndefined();
    expect(runtimeBeforeAttempt.body.data.activeAttempt).toBeNull();
    expect(startedLessonAttempt.status).toBe(201);
    expect(startedLessonAttempt.body.data.status).toBe('in_progress');
    expect(startedLessonAttempt.body.data.exerciseIds).toEqual([String(visibleExercise._id)]);
    expect(startedLessonAttempt.body.data.answers).toHaveLength(0);
    expect(repeatedLessonAttempt.status).toBe(201);
    expect(repeatedLessonAttempt.body.data.id).toBe(startedLessonAttempt.body.data.id);
    expect(duplicateExerciseSubsetAttempt.status).toBe(400);
    expect(draftExerciseSubsetAttempt.status).toBe(400);
    expect(emptyLessonAttempt.status).toBe(400);
    expect(fetchedAttempt.status).toBe(200);
    expect(fetchedAttempt.body.data.id).toBe(startedLessonAttempt.body.data.id);
    expect(otherLearnerFetchedAttempt.status).toBe(404);
    expect(runtimeAfterAttempt.status).toBe(200);
    expect(runtimeAfterAttempt.body.data.activeAttempt.id).toBe(startedLessonAttempt.body.data.id);
    expect(exerciseAttemptWithActiveLessonAttempt.status).toBe(201);
    expect(exerciseAttemptWithActiveLessonAttempt.body.data.id).toBe(startedLessonAttempt.body.data.id);
    expect(draftExerciseAttempt.status).toBe(404);
    expect(invalidAttemptSubmission.status).toBe(400);
    expect(clientScoredSubmission.status).toBe(400);
    expect(submittedAttempt.status).toBe(200);
    expect(submittedAttempt.body.data.attempt.status).toBe('scored');
    expect(submittedAttempt.body.data.attempt.answers[0]).toMatchObject({
      type: 'multiple_choice',
      exerciseId: String(visibleExercise._id),
      selectedOptionIds: ['a'],
    });
    expect(submittedAttempt.body.data.attempt.scoreSummary).toMatchObject({
      score: 1,
      maxScore: 1,
      percentage: 100,
      passed: true,
      correctCount: 1,
      totalCount: 1,
    });
    expect(submittedAttempt.body.data.feedback[0]).toMatchObject({
      exerciseId: String(visibleExercise._id),
      isCorrect: true,
      correctOptionIds: ['a'],
      explanation: 'Selam is a common greeting.',
    });
    expect(duplicateSubmission.status).toBe(409);
    expect(otherLearnerSubmission.status).toBe(404);
    expect(attemptResult.status).toBe(200);
    expect(attemptResult.body.data.feedback).toHaveLength(1);
    expect(attemptHistory.status).toBe(200);
    expect(attemptHistory.body.data.items.map((attempt: { id: string }) => attempt.id)).toEqual([
      startedLessonAttempt.body.data.id,
    ]);
    expect(lessonAttemptHistory.status).toBe(200);
    expect(lessonAttemptHistory.body.data.items).toHaveLength(1);
    expect(retryAttempt.status).toBe(201);
    expect(retryAttempt.body.data.id).not.toBe(startedLessonAttempt.body.data.id);
    expect(retryAttempt.body.data.attemptNumber).toBe(2);
    expect(retryAttempt.body.data.status).toBe('in_progress');
    expect(abandonedRetry.status).toBe(200);
    expect(abandonedRetry.body.data.id).toBe(retryAttempt.body.data.id);
    expect(abandonedRetry.body.data.status).toBe('abandoned');
    expect(duplicateAbandon.status).toBe(409);
    expect(otherLearnerAbandon.status).toBe(404);
    expect(thirdAttempt.status).toBe(201);
    expect(thirdAttempt.body.data.id).not.toBe(retryAttempt.body.data.id);
    expect(thirdAttempt.body.data.attemptNumber).toBe(3);
    expect(failedSubmittedAttempt.status).toBe(200);
    expect(failedSubmittedAttempt.body.data.attempt.status).toBe('scored');
    expect(failedSubmittedAttempt.body.data.attempt.scoreSummary).toMatchObject({
      score: 0,
      maxScore: 1,
      percentage: 0,
      passed: false,
      correctCount: 0,
      totalCount: 1,
    });
    expect(expandedAttemptHistory.status).toBe(200);
    expect(expandedAttemptHistory.body.data.items.map((attempt: { id: string }) => attempt.id)).toEqual([
      thirdAttempt.body.data.id,
      retryAttempt.body.data.id,
      startedLessonAttempt.body.data.id,
    ]);
    expect(learnerLessonPerformance.status).toBe(403);
    expect(lessonPerformance.status).toBe(200);
    expect(adminLessonPerformance.status).toBe(200);
    expect(lessonPerformance.body.data).toMatchObject({
      lessonId: String(visibleLesson._id),
      totalAttempts: 3,
      scoredAttempts: 2,
      averageScore: 0.5,
      averagePercentage: 50,
      passCount: 1,
      passRate: 50,
      recentAttemptCount: 3,
    });
    expect(lessonPerformance.body.data.exerciseBreakdown).toEqual([
      {
        exerciseId: String(visibleExercise._id),
        totalAnswers: 2,
        correctCount: 1,
        correctRate: 50,
        averageScore: 0.5,
        averagePercentage: 50,
      },
      {
        exerciseId: String(draftExercise._id),
        totalAnswers: 0,
        correctCount: 0,
        correctRate: null,
        averageScore: null,
        averagePercentage: null,
      },
    ]);
    expect(JSON.stringify(lessonPerformance.body.data)).not.toContain('learner@example.com');
    expect(JSON.stringify(lessonPerformance.body.data)).not.toContain('selectedOptionIds');
    expect(exercisePerformance.status).toBe(200);
    expect(exercisePerformance.body.data).toMatchObject({
      lessonId: String(visibleLesson._id),
      exerciseId: String(visibleExercise._id),
      totalAttempts: 3,
      scoredAttempts: 2,
      averageScore: 0.5,
      averagePercentage: 50,
      passCount: 1,
      passRate: 50,
      recentAttemptCount: 3,
    });
    expect(JSON.stringify(exercisePerformance.body.data)).not.toContain('learner@example.com');
    expect(JSON.stringify(exercisePerformance.body.data)).not.toContain('selectedOptionIds');
    expect(search.status).toBe(200);
    expect(search.body.data.items.map((lesson: { id: string }) => lesson.id)).toEqual([
      String(visibleLesson._id),
    ]);
    expect(await AuditLogModel.countDocuments({ action: 'learning.language.selected' })).toBe(1);
    expect(await ProgressModel.countDocuments()).toBe(3);
    expect(
      await waitForCount(
        () => NotificationModel.countDocuments({ recipientUserId: learner.userId }),
        4,
      ),
    ).toBe(4);
  });

  it('supports community discussions, moderation, and notification read state', async () => {
    const app = createApp();
    const author = await createSignedInUser(app, { email: 'author@example.com' });
    const replier = await createSignedInUser(app, { email: 'replier@example.com' });
    const manager = await createSignedInUser(app, {
      email: 'manager@example.com',
      role: 'content_manager',
    });
    const language = await LanguageModel.create({
      name: 'Amharic',
      slug: 'amharic',
      script: 'Ethiopic',
      status: 'active',
      proficiencyLevels: beginnerLevel,
    });
    const unit = await UnitModel.create({
      languageId: language._id,
      title: 'Basics',
      slug: 'basics',
      order: 0,
      publishState: 'published',
    });
    const lesson = await LessonModel.create({
      languageId: language._id,
      unitId: unit._id,
      title: 'Greetings',
      slug: 'greetings',
      order: 0,
      publishState: 'published',
      contentBlocks: [{ type: 'text', body: 'Selam' }],
    });

    const staffCreateThread = await request(app)
      .post('/api/v1/community/threads')
      .set('Cookie', manager.cookieHeader)
      .send({
        lessonId: String(lesson._id),
        title: 'Staff cannot create learner thread',
      });
    const invalidThread = await request(app)
      .post('/api/v1/community/threads')
      .set('Cookie', author.cookieHeader)
      .send({
        title: 'Missing scope',
      });
    const createdThread = await request(app)
      .post('/api/v1/community/threads')
      .set('Cookie', author.cookieHeader)
      .send({
        lessonId: String(lesson._id),
        title: 'How do I pronounce Selam?',
      });
    const listedThreads = await request(app)
      .get(`/api/v1/community/threads?lessonId=${String(lesson._id)}`)
      .set('Cookie', replier.cookieHeader);
    const createdReply = await request(app)
      .post(`/api/v1/community/threads/${createdThread.body.data.id}/posts`)
      .set('Cookie', replier.cookieHeader)
      .send({
        content: 'Try a soft ending sound.',
      });
    const unreadCount = await waitForCount(
      () => NotificationModel.countDocuments({ recipientUserId: author.userId, readAt: null }),
      1,
    );
    const notifications = await request(app)
      .get('/api/v1/notifications?unreadOnly=true')
      .set('Cookie', author.cookieHeader);
    const markRead = await request(app)
      .post(`/api/v1/notifications/${notifications.body.data.items[0].id}/read`)
      .set('Cookie', author.cookieHeader);
    const countAfterRead = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set('Cookie', author.cookieHeader);
    const markAllRead = await request(app)
      .post('/api/v1/notifications/read-all')
      .set('Cookie', author.cookieHeader);
    const learnerModeration = await request(app)
      .post(`/api/v1/community/posts/${createdReply.body.data.id}/moderation`)
      .set('Cookie', author.cookieHeader)
      .send({
        moderationState: 'hidden',
      });
    const staffModeration = await request(app)
      .post(`/api/v1/community/posts/${createdReply.body.data.id}/moderation`)
      .set('Cookie', manager.cookieHeader)
      .send({
        moderationState: 'hidden',
      });
    const visiblePostsAfterModeration = await request(app)
      .get(`/api/v1/community/threads/${createdThread.body.data.id}/posts`)
      .set('Cookie', author.cookieHeader);

    expect(staffCreateThread.status).toBe(403);
    expect(invalidThread.status).toBe(400);
    expect(createdThread.status).toBe(201);
    expect(createdThread.body.data).toMatchObject({
      authorUserId: author.userId,
      lessonId: String(lesson._id),
      languageId: String(language._id),
      title: 'How do I pronounce Selam?',
      moderationState: 'visible',
      replyCount: 0,
    });
    expect(listedThreads.status).toBe(200);
    expect(listedThreads.body.data.items).toHaveLength(1);
    expect(createdReply.status).toBe(201);
    expect(createdReply.body.data).toMatchObject({
      threadId: createdThread.body.data.id,
      authorUserId: replier.userId,
      content: 'Try a soft ending sound.',
    });
    expect(unreadCount).toBe(1);
    expect(notifications.status).toBe(200);
    expect(notifications.body.data.items[0]).toMatchObject({
      recipientUserId: author.userId,
      actorUserId: replier.userId,
      type: 'forum_reply',
      sourceType: 'forum_post',
      sourceId: createdReply.body.data.id,
      readAt: null,
    });
    expect(markRead.status).toBe(200);
    expect(markRead.body.data.readAt).not.toBeNull();
    expect(countAfterRead.status).toBe(200);
    expect(countAfterRead.body.data.unreadCount).toBe(0);
    expect(markAllRead.status).toBe(200);
    expect(markAllRead.body.data.unreadCount).toBe(0);
    expect(learnerModeration.status).toBe(403);
    expect(staffModeration.status).toBe(200);
    expect(staffModeration.body.data.moderationState).toBe('hidden');
    expect(visiblePostsAfterModeration.status).toBe(200);
    expect(visiblePostsAfterModeration.body.data.items).toHaveLength(0);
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

  it('changes password and revokes active sessions', async () => {
    const app = createApp();
    const registration = await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });
    const cookieHeader = createCookieHeader(getSetCookieHeaders(registration));

    const invalid = await request(app)
      .post('/api/v1/auth/password/change')
      .set('Cookie', cookieHeader)
      .send({
        currentPassword: 'wrong-password',
        newPassword: 'NewStrongPass456!',
      });
    const success = await request(app)
      .post('/api/v1/auth/password/change')
      .set('Cookie', cookieHeader)
      .send({
        currentPassword: 'StrongPass123!',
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
    const revokedSession = await SessionModel.findOne({ revokeReason: 'password_changed' });
    const user = await UserModel.findOne({ email: 'learner@example.com' }).lean();

    expect(invalid.status).toBe(401);
    expect(success.status).toBe(200);
    expect(success.body.data.changed).toBe(true);
    expect(getSetCookieHeaders(success)).toHaveLength(2);
    expect(oldSessionAccess.status).toBe(401);
    expect(oldPasswordLogin.status).toBe(401);
    expect(newPasswordLogin.status).toBe(200);
    expect(revokedSession).toBeTruthy();
    expect(user?.passwordChangedAt).toBeTruthy();
    expect(await AuditLogModel.countDocuments({ action: 'account.password.changed' })).toBe(1);
  });

  it('lists sessions and revokes other active sessions', async () => {
    const app = createApp();
    const registration = await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });
    const firstCookieHeader = createCookieHeader(getSetCookieHeaders(registration));
    const secondLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });
    const secondCookieHeader = createCookieHeader(getSetCookieHeaders(secondLogin));

    const sessions = await request(app)
      .get('/api/v1/auth/sessions')
      .set('Cookie', secondCookieHeader);
    const revokeOthers = await request(app)
      .delete('/api/v1/auth/sessions/others')
      .set('Cookie', secondCookieHeader);
    const firstSessionAccess = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', firstCookieHeader);
    const secondSessionAccess = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', secondCookieHeader);

    expect(sessions.status).toBe(200);
    expect(sessions.body.data.items).toHaveLength(2);
    expect(sessions.body.data.items.filter((session: { isCurrent: boolean }) => session.isCurrent))
      .toHaveLength(1);
    expect(sessions.body.data.items[0].refreshTokenHash).toBeUndefined();
    expect(revokeOthers.status).toBe(200);
    expect(revokeOthers.body.data.revokedCount).toBe(1);
    expect(firstSessionAccess.status).toBe(401);
    expect(secondSessionAccess.status).toBe(200);
    expect(await AuditLogModel.countDocuments({ action: 'account.sessions.revoked_other' })).toBe(1);
  });

  it('revokes an owned session and clears cookies for the current session', async () => {
    const app = createApp();
    const registration = await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });
    const cookieHeader = createCookieHeader(getSetCookieHeaders(registration));
    const session = await SessionModel.findOne().lean();

    const response = await request(app)
      .delete(`/api/v1/auth/sessions/${String(session?._id)}`)
      .set('Cookie', cookieHeader);
    const revokedSession = await SessionModel.findById(session?._id).lean();

    expect(response.status).toBe(200);
    expect(response.body.data.revoked).toBe(true);
    expect(getSetCookieHeaders(response)).toHaveLength(2);
    expect(revokedSession?.revokedAt).toBeTruthy();
    expect(await AuditLogModel.countDocuments({ action: 'account.session.revoked' })).toBe(1);
  });

  it('allows system admins to create, list, update, suspend, and reactivate users', async () => {
    const app = createApp();
    const registration = await request(app).post('/api/v1/auth/register').send({
      email: 'admin@example.com',
      password: 'StrongPass123!',
    });
    const adminId = registration.body.data.id as string;

    await UserModel.findByIdAndUpdate(adminId, {
      $set: {
        role: 'system_admin',
      },
    });

    const adminCookieHeader = createCookieHeader(getSetCookieHeaders(registration));
    const created = await request(app)
      .post('/api/v1/admin/users')
      .set('Cookie', adminCookieHeader)
      .send({
        email: 'Manager@example.com',
        password: 'StrongPass123!',
        displayName: 'Manager One',
        role: 'content_manager',
      });
    const managerId = created.body.data.id as string;
    const listed = await request(app)
      .get('/api/v1/admin/users?role=content_manager&search=manager')
      .set('Cookie', adminCookieHeader);
    const detail = await request(app)
      .get(`/api/v1/admin/users/${managerId}`)
      .set('Cookie', adminCookieHeader);
    const updated = await request(app)
      .patch(`/api/v1/admin/users/${managerId}`)
      .set('Cookie', adminCookieHeader)
      .send({
        displayName: 'Manager Updated',
        role: 'learner',
      });
    const suspended = await request(app)
      .post(`/api/v1/admin/users/${managerId}/suspend`)
      .set('Cookie', adminCookieHeader)
      .send({
        reason: 'Policy review',
      });
    const reactivated = await request(app)
      .post(`/api/v1/admin/users/${managerId}/reactivate`)
      .set('Cookie', adminCookieHeader);

    expect(created.status).toBe(201);
    expect(created.body.data.email).toBe('manager@example.com');
    expect(created.body.data.passwordHash).toBeUndefined();
    expect(listed.status).toBe(200);
    expect(listed.body.data.items).toHaveLength(1);
    expect(detail.status).toBe(200);
    expect(detail.body.data.email).toBe('manager@example.com');
    expect(detail.body.data.passwordHash).toBeUndefined();
    expect(updated.status).toBe(200);
    expect(updated.body.data.displayName).toBe('Manager Updated');
    expect(updated.body.data.role).toBe('learner');
    expect(suspended.status).toBe(200);
    expect(suspended.body.data.status).toBe('suspended');
    expect(suspended.body.data.suspensionReason).toBe('Policy review');
    expect(reactivated.status).toBe(200);
    expect(reactivated.body.data.status).toBe('active');
    expect(await AuditLogModel.countDocuments({ action: /^admin\.user\./ })).toBe(4);
  });

  it('blocks non-admin user management and protects admin self role/status changes', async () => {
    const app = createApp();
    const learnerRegistration = await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });
    const adminRegistration = await request(app).post('/api/v1/auth/register').send({
      email: 'admin@example.com',
      password: 'StrongPass123!',
    });
    const adminId = adminRegistration.body.data.id as string;

    await UserModel.findByIdAndUpdate(adminId, {
      $set: {
        role: 'system_admin',
      },
    });

    const learnerCookieHeader = createCookieHeader(getSetCookieHeaders(learnerRegistration));
    const adminCookieHeader = createCookieHeader(getSetCookieHeaders(adminRegistration));
    const forbiddenList = await request(app)
      .get('/api/v1/admin/users')
      .set('Cookie', learnerCookieHeader);
    const selfRoleChange = await request(app)
      .patch(`/api/v1/admin/users/${adminId}`)
      .set('Cookie', adminCookieHeader)
      .send({
        role: 'learner',
      });
    const selfSuspend = await request(app)
      .post(`/api/v1/admin/users/${adminId}/suspend`)
      .set('Cookie', adminCookieHeader)
      .send({
        reason: 'Self test',
      });

    expect(forbiddenList.status).toBe(403);
    expect(selfRoleChange.status).toBe(403);
    expect(selfSuspend.status).toBe(403);
  });

  it('allows system admins to revoke a user sessions', async () => {
    const app = createApp();
    const adminRegistration = await request(app).post('/api/v1/auth/register').send({
      email: 'admin@example.com',
      password: 'StrongPass123!',
    });
    const learnerRegistration = await request(app).post('/api/v1/auth/register').send({
      email: 'learner@example.com',
      password: 'StrongPass123!',
    });
    const adminId = adminRegistration.body.data.id as string;
    const learnerId = learnerRegistration.body.data.id as string;

    await UserModel.findByIdAndUpdate(adminId, {
      $set: {
        role: 'system_admin',
      },
    });

    const adminCookieHeader = createCookieHeader(getSetCookieHeaders(adminRegistration));
    const learnerCookieHeader = createCookieHeader(getSetCookieHeaders(learnerRegistration));
    const response = await request(app)
      .post(`/api/v1/admin/users/${learnerId}/sessions/revoke`)
      .set('Cookie', adminCookieHeader);
    const learnerSessionAccess = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', learnerCookieHeader);
    const revokedSession = await SessionModel.findOne({
      userId: learnerId,
      revokeReason: 'admin_revoked',
    }).lean();

    expect(response.status).toBe(200);
    expect(response.body.data.revokedCount).toBe(1);
    expect(learnerSessionAccess.status).toBe(401);
    expect(revokedSession).toBeTruthy();
    expect(await AuditLogModel.countDocuments({ action: 'admin.user.sessions_revoked' })).toBe(1);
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
