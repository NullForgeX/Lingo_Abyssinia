import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { connectDatabase, disconnectDatabase } from '../connection.js';
import { startMongoTestHarness, type MongoTestHarness } from '@lingo/testing';
import { CertificateModel } from './certificate.js';
import { LanguageModel } from './language.js';
import { ProgressModel } from './progress.js';
import { UserModel } from './user.js';

describe('database certificate model', () => {
  let mongoHarness: MongoTestHarness | undefined;

  beforeAll(async () => {
    mongoHarness = await startMongoTestHarness('lingo_certificate_database_test');
    await connectDatabase(mongoHarness.uri);

    await Promise.all([
      UserModel.init(),
      LanguageModel.init(),
      ProgressModel.init(),
      CertificateModel.init(),
    ]);
    await Promise.all([
      UserModel.syncIndexes(),
      LanguageModel.syncIndexes(),
      ProgressModel.syncIndexes(),
      CertificateModel.syncIndexes(),
    ]);
  }, 180_000);

  beforeEach(async () => {
    await Promise.all([
      CertificateModel.deleteMany({}),
      ProgressModel.deleteMany({}),
      LanguageModel.deleteMany({}),
      UserModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await disconnectDatabase();
    if (mongoHarness) {
      await mongoHarness.stop();
    }
  }, 180_000);

  async function createFixture() {
    const learner = await UserModel.create({
      email: 'learner@example.com',
      passwordHash: 'hash',
    });
    const language = await LanguageModel.create({
      name: 'Amharic',
      slug: 'amharic',
      script: 'Ethiopic',
      proficiencyLevels: [{ code: 'beginner', label: 'Beginner', order: 0 }],
    });
    const progress = await ProgressModel.create({
      learnerId: learner._id,
      languageId: language._id,
      scope: 'language',
      completionPercentage: 100,
      completedLessonCount: 10,
      totalLessonCount: 10,
    });

    return { learner, language, progress };
  }

  it('stores certificates with expected defaults', async () => {
    const { learner, language, progress } = await createFixture();

    const certificate = await CertificateModel.create({
      learnerId: learner._id,
      languageId: language._id,
      qualificationBasis: {
        languageId: language._id,
        progressId: progress._id,
        completedLessonCount: 10,
        totalLessonCount: 10,
        completionPercentage: 100,
      },
      verification: {
        code: 'LINGO-AMH-2026-0001',
      },
    });

    expect(certificate.status).toBe('pending');
    expect(certificate.issuedAt).toBeNull();
    expect(certificate.revokedAt).toBeNull();
  });

  it('enforces unique verification codes', async () => {
    const { learner, language } = await createFixture();

    await CertificateModel.create({
      learnerId: learner._id,
      languageId: language._id,
      qualificationBasis: {
        languageId: language._id,
        completionPercentage: 100,
      },
      verification: {
        code: 'LINGO-AMH-2026-0001',
      },
    });

    await expect(
      CertificateModel.create({
        learnerId: learner._id,
        languageId: language._id,
        qualificationBasis: {
          languageId: language._id,
          completionPercentage: 100,
        },
        verification: {
          code: 'LINGO-AMH-2026-0001',
        },
      }),
    ).rejects.toThrow();
  });

  it('validates status and qualification bounds', async () => {
    const { learner, language } = await createFixture();

    await expect(
      CertificateModel.create({
        learnerId: learner._id,
        languageId: language._id,
        status: 'expired',
        qualificationBasis: {
          languageId: language._id,
          completionPercentage: 100,
        },
        verification: {
          code: 'LINGO-AMH-2026-0001',
        },
      }),
    ).rejects.toThrow();

    await expect(
      CertificateModel.create({
        learnerId: learner._id,
        languageId: language._id,
        qualificationBasis: {
          languageId: language._id,
          completionPercentage: 101,
        },
        verification: {
          code: 'LINGO-AMH-2026-0002',
        },
      }),
    ).rejects.toThrow();
  });

  it('supports certificate query patterns for later phases', async () => {
    const { learner, language } = await createFixture();

    await CertificateModel.create({
      learnerId: learner._id,
      languageId: language._id,
      status: 'issued',
      issuedAt: new Date(),
      qualificationBasis: {
        languageId: language._id,
        completionPercentage: 100,
      },
      verification: {
        code: 'LINGO-AMH-2026-0001',
      },
    });

    await expect(
      CertificateModel.find({ learnerId: learner._id, status: 'issued' })
        .sort({ issuedAt: -1 })
        .exec(),
    ).resolves.toHaveLength(1);
    await expect(
      CertificateModel.findOne({ 'verification.code': 'LINGO-AMH-2026-0001' }).exec(),
    ).resolves.toBeTruthy();
  });
});
