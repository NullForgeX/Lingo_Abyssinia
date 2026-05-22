import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../app.js';

import { registerTestUser, revokeAllSessions } from './helpers/auth-helpers.js';
import {
  clearAllCollections,
  startSharedTestHarness,
  stopSharedTestHarness,
  type MongoTestHarness,
} from './helpers/test-harness.js';

type Role = 'learner' | 'content_manager' | 'system_admin';
type HttpMethod = 'get' | 'post' | 'patch' | 'delete';

type RouteCase = {
  name: string;
  method: HttpMethod;
  path: string;
  body?: Record<string, unknown>;
  allow: ReadonlySet<Role>;
};

const learnerOnly: ReadonlySet<Role> = new Set(['learner']);
const staffOnly: ReadonlySet<Role> = new Set(['content_manager', 'system_admin']);
const adminOnly: ReadonlySet<Role> = new Set(['system_admin']);
const anyAuthenticated: ReadonlySet<Role> = new Set([
  'learner',
  'content_manager',
  'system_admin',
]);

const protectedRoutes: RouteCase[] = [
  // Auth profile
  { name: 'auth.me', method: 'get', path: '/api/v1/auth/me', allow: anyAuthenticated },
  { name: 'auth.profile.get', method: 'get', path: '/api/v1/auth/profile', allow: anyAuthenticated },
  {
    name: 'auth.profile.update',
    method: 'patch',
    path: '/api/v1/auth/profile',
    body: { displayName: 'Profile Probe' },
    allow: anyAuthenticated,
  },
  { name: 'auth.sessions.list', method: 'get', path: '/api/v1/auth/sessions', allow: anyAuthenticated },
  {
    name: 'auth.sessions.revoke-others',
    method: 'delete',
    path: '/api/v1/auth/sessions/others',
    allow: anyAuthenticated,
  },

  // Admin user management
  { name: 'admin.users.list', method: 'get', path: '/api/v1/admin/users', allow: adminOnly },
  {
    name: 'admin.users.create',
    method: 'post',
    path: '/api/v1/admin/users',
    body: { email: 'probe@example.com', role: 'learner' },
    allow: adminOnly,
  },
  {
    name: 'admin.users.detail',
    method: 'get',
    path: '/api/v1/admin/users/507f1f77bcf86cd799439011',
    allow: adminOnly,
  },

  // Curriculum management (content)
  { name: 'content.languages.list', method: 'get', path: '/api/v1/content/languages', allow: staffOnly },
  {
    name: 'content.languages.create',
    method: 'post',
    path: '/api/v1/content/languages',
    body: { code: 'xx', name: 'Probe', levels: [{ code: 'a', label: 'A', order: 0 }] },
    allow: staffOnly,
  },

  // Learner-only learning routes
  { name: 'learning.languages.list', method: 'get', path: '/api/v1/learning/languages', allow: learnerOnly },
  { name: 'learning.dashboard', method: 'get', path: '/api/v1/learning/dashboard', allow: learnerOnly },
  { name: 'learning.progress', method: 'get', path: '/api/v1/learning/progress', allow: learnerOnly },
  { name: 'learning.badges', method: 'get', path: '/api/v1/learning/badges', allow: learnerOnly },
  { name: 'learning.certificates', method: 'get', path: '/api/v1/learning/certificates', allow: learnerOnly },
  { name: 'learning.leaderboard', method: 'get', path: '/api/v1/learning/leaderboard', allow: learnerOnly },

  // Staff reports
  { name: 'reports.progress', method: 'get', path: '/api/v1/reports/progress', allow: staffOnly },

  // Community (any authenticated for reads; learner-only for create; staff for moderation)
  { name: 'community.threads.list', method: 'get', path: '/api/v1/community/threads', allow: anyAuthenticated },
  {
    name: 'community.threads.create',
    method: 'post',
    path: '/api/v1/community/threads',
    body: { title: 'Probe', body: 'Probe body content for authz check.' },
    allow: learnerOnly,
  },
  {
    name: 'community.thread.moderate',
    method: 'post',
    path: '/api/v1/community/threads/507f1f77bcf86cd799439011/moderation',
    body: { moderationState: 'hidden' },
    allow: staffOnly,
  },

  // Notifications
  {
    name: 'notifications.list',
    method: 'get',
    path: '/api/v1/notifications',
    allow: anyAuthenticated,
  },
  {
    name: 'notifications.unread-count',
    method: 'get',
    path: '/api/v1/notifications/unread-count',
    allow: anyAuthenticated,
  },
  {
    name: 'notifications.read-all',
    method: 'post',
    path: '/api/v1/notifications/read-all',
    allow: anyAuthenticated,
  },
];

const allRoles: Role[] = ['learner', 'content_manager', 'system_admin'];

async function sendCase(
  app: ReturnType<typeof createApp>,
  route: RouteCase,
  cookieHeader: string | null,
) {
  const builder = request(app)[route.method](route.path);
  const withCookie = cookieHeader ? builder.set('Cookie', cookieHeader) : builder;

  return route.body ? withCookie.send(route.body) : withCookie.send();
}

describe('authorization matrix', () => {
  let mongoHarness: MongoTestHarness | undefined;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    mongoHarness = await startSharedTestHarness('lingo_authz_matrix_test');
    app = createApp();
  }, 180_000);

  beforeEach(async () => {
    await clearAllCollections();
  });

  afterAll(async () => {
    await stopSharedTestHarness(mongoHarness);
  }, 180_000);

  describe('anonymous users', () => {
    for (const route of protectedRoutes) {
      it(`denies ${route.name} (${route.method.toUpperCase()} ${route.path})`, async () => {
        const response = await sendCase(app, route, null);

        expect(response.status).toBe(401);
        expect(response.body.success).toBe(false);
        expect(response.body.error.code).toBe('unauthorized');
      });
    }
  });

  describe('role enforcement', () => {
    for (const role of allRoles) {
      for (const route of protectedRoutes) {
        const shouldAllow = route.allow.has(role);
        const expectation = shouldAllow ? 'allows' : 'denies';

        it(`${expectation} ${role} on ${route.name}`, async () => {
          const user = await registerTestUser(app, { role });
          const response = await sendCase(app, route, user.cookieHeader);

          if (shouldAllow) {
            expect(response.status).not.toBe(401);
            expect(response.status).not.toBe(403);
          } else {
            expect([401, 403]).toContain(response.status);
            expect(response.body.success).toBe(false);
            expect(['unauthorized', 'forbidden']).toContain(response.body.error.code);
          }
        });
      }
    }
  });

  describe('suspended users', () => {
    it('rejects subsequent protected requests after suspension and revokes sessions', async () => {
      const user = await registerTestUser(app, { role: 'learner' });

      const initial = await request(app)
        .get('/api/v1/auth/me')
        .set('Cookie', user.cookieHeader);
      expect(initial.status).toBe(200);

      const { UserModel, SessionModel } = await import('@lingo/database');
      await UserModel.findByIdAndUpdate(user.userId, { $set: { status: 'suspended' } });

      const blocked = await request(app)
        .get('/api/v1/auth/me')
        .set('Cookie', user.cookieHeader);

      expect(blocked.status).toBe(401);

      const activeSessions = await SessionModel.countDocuments({
        userId: user.userId,
        revokedAt: null,
      });
      expect(activeSessions).toBe(0);
    });
  });

  describe('revoked sessions', () => {
    it('rejects requests for sessions that have been admin-revoked', async () => {
      const user = await registerTestUser(app, { role: 'learner' });

      const initial = await request(app)
        .get('/api/v1/auth/me')
        .set('Cookie', user.cookieHeader);
      expect(initial.status).toBe(200);

      await revokeAllSessions(user.userId);

      const blocked = await request(app)
        .get('/api/v1/auth/me')
        .set('Cookie', user.cookieHeader);

      expect(blocked.status).toBe(401);
    });
  });
});
