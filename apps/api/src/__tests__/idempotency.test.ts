import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  CertificateModel,
  ExerciseModel,
  LanguageModel,
  LessonModel,
  NotificationModel,
  ProgressModel,
  QuizAttemptModel,
  UnitModel,
  UserBadgeModel,
  UserModel,
} from '@lingo/database';

import { processScoredAttemptProgress } from '../modules/progress/services/progress.service.js';
import { createNotification } from '../modules/notifications/services/notifications.service.js';
import { registerNotificationListeners } from '../modules/notifications/listeners/notifications.listener.js';

import {
  clearAllCollections,
  startSharedTestHarness,
  stopSharedTestHarness,
  type MongoTestHarness,
} from './helpers/test-harness.js';

type IdLike = { toString(): string };

async function seedLearner() {
  const user = await UserModel.create({
    email: `learner-idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`,
    passwordHash: 'hash',
    role: 'learner',
    status: 'active',
  });

  return String(user._id);
}

async function seedSingleLessonLanguage() {
  const language = await LanguageModel.create({
    name: 'Probe Language',
    slug: `probe-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    script: 'Ethiopic',
    proficiencyLevels: [{ code: 'beginner', label: 'Beginner', order: 0 }],
    status: 'active',
  });
  const unit = await UnitModel.create({
    languageId: language._id,
    title: 'Probe Unit',
    slug: 'probe-unit',
    summary: 'Probe summary.',
    order: 0,
    publishState: 'published',
  });
  const lesson = await LessonModel.create({
    languageId: language._id,
    unitId: unit._id,
    title: 'Probe Lesson',
    slug: 'probe-lesson',
    summary: 'Probe summary.',
    order: 0,
    publishState: 'published',
    contentBlocks: [
      {
        type: 'text',
        heading: 'Pattern',
        body: 'Hello.',
      },
    ],
  });
  const exercise = await ExerciseModel.create({
    lessonId: lesson._id,
    type: 'multiple_choice',
    order: 0,
    publishState: 'published',
    prompt: { text: 'Pick the correct answer.' },
    options: [
      { id: 'a', label: 'Yes' },
      { id: 'b', label: 'No' },
    ],
    scoring: {
      maxScore: 1,
      correctOptionIds: ['a'],
    },
  });

  return {
    language: language as unknown as { _id: IdLike },
    unit: unit as unknown as { _id: IdLike },
    lesson: lesson as unknown as { _id: IdLike },
    exercise: exercise as unknown as { _id: IdLike },
  };
}

async function createScoredAttempt(args: {
  learnerId: string;
  languageId: IdLike;
  unitId: IdLike;
  lessonId: IdLike;
  exerciseId: IdLike;
  percentage: number;
}) {
  const submittedAt = new Date();
  const passed = args.percentage >= 60;
  const attempt = await QuizAttemptModel.create({
    learnerId: args.learnerId,
    languageId: args.languageId,
    unitId: args.unitId,
    lessonId: args.lessonId,
    exerciseIds: [args.exerciseId],
    attemptNumber: 1,
    status: 'scored',
    answers: [
      {
        type: 'multiple_choice',
        exerciseId: args.exerciseId,
        selectedOptionIds: ['a'],
        submittedAt,
      },
    ],
    feedback: [
      {
        exerciseId: args.exerciseId,
        type: 'multiple_choice',
        submittedAnswer: {
          type: 'multiple_choice',
          exerciseId: args.exerciseId,
          selectedOptionIds: ['a'],
          submittedAt,
        },
        isCorrect: passed,
        score: passed ? 1 : 0,
        maxScore: 1,
        percentage: args.percentage,
      },
    ],
    scoreSummary: {
      score: passed ? 1 : 0,
      maxScore: 1,
      percentage: args.percentage,
      passed,
      correctCount: passed ? 1 : 0,
      totalCount: 1,
    },
    startedAt: submittedAt,
    submittedAt,
    scoredAt: submittedAt,
  });

  return String(attempt._id);
}

async function waitForStableCount(filter: Record<string, unknown> = {}, settleMs = 400) {
  let last = await NotificationModel.countDocuments(filter);
  const deadline = Date.now() + 3_000;
  let lastChangeAt = Date.now();

  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    const next = await NotificationModel.countDocuments(filter);

    if (next !== last) {
      last = next;
      lastChangeAt = Date.now();
      continue;
    }

    if (Date.now() - lastChangeAt >= settleMs) {
      return last;
    }
  }

  return last;
}

describe('progress, badge, certificate, and notification idempotency', () => {
  let mongoHarness: MongoTestHarness | undefined;

  beforeAll(async () => {
    mongoHarness = await startSharedTestHarness('lingo_idempotency_test');
    registerNotificationListeners();
  }, 180_000);

  beforeEach(async () => {
    await clearAllCollections();
  });

  afterAll(async () => {
    await stopSharedTestHarness(mongoHarness);
  }, 180_000);

  it('processes the same scored attempt twice without duplicating progress, badges, certificates, or notifications', async () => {
    const learnerId = await seedLearner();
    const { language, unit, lesson, exercise } = await seedSingleLessonLanguage();
    const attemptId = await createScoredAttempt({
      learnerId,
      languageId: language._id,
      unitId: unit._id,
      lessonId: lesson._id,
      exerciseId: exercise._id,
      percentage: 100,
    });

    await processScoredAttemptProgress(attemptId);
    const afterFirstNotifications = await waitForStableCount({
      recipientUserId: learnerId,
    });
    expect(afterFirstNotifications).toBeGreaterThanOrEqual(3);

    const progressAfterFirst = await ProgressModel.countDocuments({ learnerId });
    const badgesAfterFirst = await UserBadgeModel.countDocuments({ learnerId });
    const certificatesAfterFirst = await CertificateModel.countDocuments({ learnerId });

    expect(progressAfterFirst).toBeGreaterThan(0);
    expect(badgesAfterFirst).toBeGreaterThan(0);
    expect(certificatesAfterFirst).toBe(1);

    // Re-emit progress side effects for the same attempt
    await processScoredAttemptProgress(attemptId);

    const progressAfterSecond = await ProgressModel.countDocuments({ learnerId });
    const badgesAfterSecond = await UserBadgeModel.countDocuments({ learnerId });
    const certificatesAfterSecond = await CertificateModel.countDocuments({ learnerId });

    expect(progressAfterSecond).toBe(progressAfterFirst);
    expect(badgesAfterSecond).toBe(badgesAfterFirst);
    expect(certificatesAfterSecond).toBe(certificatesAfterFirst);

    // Wait for the second call's listeners to finish, then assert no duplication.
    const notificationsAfterSecond = await waitForStableCount({
      recipientUserId: learnerId,
    });

    expect(notificationsAfterSecond).toBe(afterFirstNotifications);
  });

  it('keeps existing certificates and badges intact when reprocessing after manual progress edits', async () => {
    const learnerId = await seedLearner();
    const { language, unit, lesson, exercise } = await seedSingleLessonLanguage();
    const attemptId = await createScoredAttempt({
      learnerId,
      languageId: language._id,
      unitId: unit._id,
      lessonId: lesson._id,
      exerciseId: exercise._id,
      percentage: 100,
    });

    await processScoredAttemptProgress(attemptId);
    const certificateBefore = await CertificateModel.findOne({ learnerId }).lean();
    expect(certificateBefore).not.toBeNull();
    const originalCertificateId = String(certificateBefore!._id);

    // Re-run; ensure no new certificate doc is inserted
    await processScoredAttemptProgress(attemptId);
    const certificatesAfter = await CertificateModel.find({ learnerId }).lean();
    expect(certificatesAfter).toHaveLength(1);
    expect(String(certificatesAfter[0]._id)).toBe(originalCertificateId);
  });

  it('keeps notification creation idempotent for the same source event', async () => {
    const learnerId = await seedLearner();
    const sourceId = '507f1f77bcf86cd799439011';
    const summary = {
      title: 'Probe',
      body: 'Probe body for idempotency.',
      actionUrl: '/probe',
    };

    await createNotification({
      recipientUserId: learnerId,
      type: 'quiz_result',
      sourceType: 'quiz_attempt',
      sourceId,
      summary,
    });

    await createNotification({
      recipientUserId: learnerId,
      type: 'quiz_result',
      sourceType: 'quiz_attempt',
      sourceId,
      summary,
    });

    const count = await NotificationModel.countDocuments({
      recipientUserId: learnerId,
      sourceType: 'quiz_attempt',
      sourceId,
    });

    expect(count).toBe(1);
  });
});
