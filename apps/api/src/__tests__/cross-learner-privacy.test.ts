import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  CertificateModel,
  NotificationModel,
  QuizAttemptModel,
} from '@lingo/database';

import { createApp } from '../app.js';

import { registerTestUser } from './helpers/auth-helpers.js';
import {
  clearAllCollections,
  startSharedTestHarness,
  stopSharedTestHarness,
  type MongoTestHarness,
} from './helpers/test-harness.js';

type IdLike = { toString(): string };

async function createSeedAttempt(learnerId: string) {
  const attempt = await QuizAttemptModel.create({
    learnerId,
    languageId: '6804d0f4f89d4b82ce0f8b01',
    unitId: '6804d0f4f89d4b82ce0f8b02',
    lessonId: '6804d0f4f89d4b82ce0f8b03',
    exerciseIds: ['6804d0f4f89d4b82ce0f8b04'],
    attemptNumber: 1,
    status: 'scored',
    answers: [
      {
        type: 'multiple_choice',
        exerciseId: '6804d0f4f89d4b82ce0f8b04',
        selectedOptionIds: ['a'],
        submittedAt: new Date(),
      },
    ],
    feedback: [
      {
        exerciseId: '6804d0f4f89d4b82ce0f8b04',
        type: 'multiple_choice',
        submittedAnswer: {
          type: 'multiple_choice',
          exerciseId: '6804d0f4f89d4b82ce0f8b04',
          selectedOptionIds: ['a'],
          submittedAt: new Date(),
        },
        isCorrect: true,
        score: 1,
        maxScore: 1,
        percentage: 100,
      },
    ],
    scoreSummary: {
      score: 1,
      maxScore: 1,
      percentage: 100,
      passed: true,
      correctCount: 1,
      totalCount: 1,
    },
    startedAt: new Date(),
    submittedAt: new Date(),
    scoredAt: new Date(),
  });

  return String((attempt as unknown as { _id: IdLike })._id);
}

async function createSeedCertificate(learnerId: string) {
  const certificate = await CertificateModel.create({
    learnerId,
    languageId: '6804d0f4f89d4b82ce0f8b01',
    unitId: null,
    status: 'issued',
    qualificationBasis: {
      languageId: '6804d0f4f89d4b82ce0f8b01',
      completedLessonCount: 1,
      totalLessonCount: 1,
      completionPercentage: 100,
    },
    issuedAt: new Date(),
    verification: {
      code: `LINGO-CERT-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    },
  });

  return String((certificate as unknown as { _id: IdLike })._id);
}

async function createSeedNotification(learnerId: string) {
  const notification = await NotificationModel.create({
    recipientUserId: learnerId,
    type: 'quiz_result',
    sourceType: 'quiz_attempt',
    sourceId: '6804d0f4f89d4b82ce0f8b04',
    summary: {
      title: 'Probe',
      body: 'Probe body.',
      actionUrl: '/probe',
    },
  });

  return String((notification as unknown as { _id: IdLike })._id);
}

describe('cross-learner privacy boundaries', () => {
  let mongoHarness: MongoTestHarness | undefined;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    mongoHarness = await startSharedTestHarness('lingo_privacy_test');
    app = createApp();
  }, 180_000);

  beforeEach(async () => {
    await clearAllCollections();
  });

  afterAll(async () => {
    await stopSharedTestHarness(mongoHarness);
  }, 180_000);

  it('does not let learner B view learner A attempts, results, or abandon them', async () => {
    const victim = await registerTestUser(app, { role: 'learner' });
    const attacker = await registerTestUser(app, { role: 'learner' });
    const attemptId = await createSeedAttempt(victim.userId);

    const probes = await Promise.all([
      request(app)
        .get(`/api/v1/learning/attempts/${attemptId}`)
        .set('Cookie', attacker.cookieHeader),
      request(app)
        .get(`/api/v1/learning/attempts/${attemptId}/result`)
        .set('Cookie', attacker.cookieHeader),
      request(app)
        .post(`/api/v1/learning/attempts/${attemptId}/abandon`)
        .set('Cookie', attacker.cookieHeader)
        .send({}),
    ]);

    for (const probe of probes) {
      expect(probe.status).toBe(404);
      expect(probe.body.success).toBe(false);
      expect(probe.body.error.code).toBe('not_found');
    }
  });

  it('does not let learner B view learner A certificate detail', async () => {
    const victim = await registerTestUser(app, { role: 'learner' });
    const attacker = await registerTestUser(app, { role: 'learner' });
    const certificateId = await createSeedCertificate(victim.userId);

    const probe = await request(app)
      .get(`/api/v1/learning/certificates/${certificateId}`)
      .set('Cookie', attacker.cookieHeader);

    expect(probe.status).toBe(404);
    expect(probe.body.error.code).toBe('not_found');
  });

  it('scopes learner certificate and attempt listings to the requesting learner', async () => {
    const victim = await registerTestUser(app, { role: 'learner' });
    const attacker = await registerTestUser(app, { role: 'learner' });
    await createSeedAttempt(victim.userId);
    await createSeedCertificate(victim.userId);

    const [attacks, certs] = await Promise.all([
      request(app)
        .get('/api/v1/learning/attempts')
        .set('Cookie', attacker.cookieHeader),
      request(app)
        .get('/api/v1/learning/certificates')
        .set('Cookie', attacker.cookieHeader),
    ]);

    expect(attacks.status).toBe(200);
    expect(attacks.body.data.items).toEqual([]);
    expect(certs.status).toBe(200);
    expect(certs.body.data.items).toEqual([]);
  });

  it('does not let learner B mark learner A notifications as read', async () => {
    const victim = await registerTestUser(app, { role: 'learner' });
    const attacker = await registerTestUser(app, { role: 'learner' });
    const notificationId = await createSeedNotification(victim.userId);

    const probe = await request(app)
      .post(`/api/v1/notifications/${notificationId}/read`)
      .set('Cookie', attacker.cookieHeader);

    expect(probe.status).toBe(404);
    expect(probe.body.error.code).toBe('not_found');

    const notification = await NotificationModel.findById(notificationId).lean();
    expect(notification!.readAt).toBeNull();
  });

  it('hides learner A notifications from learner B list responses', async () => {
    const victim = await registerTestUser(app, { role: 'learner' });
    const attacker = await registerTestUser(app, { role: 'learner' });
    await createSeedNotification(victim.userId);

    const probe = await request(app)
      .get('/api/v1/notifications')
      .set('Cookie', attacker.cookieHeader);

    expect(probe.status).toBe(200);
    expect(probe.body.data.items).toEqual([]);
  });
});
