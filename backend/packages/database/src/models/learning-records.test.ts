import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { connectDatabase, disconnectDatabase } from '../connection.js';
import { startMongoTestHarness, type MongoTestHarness } from '@lingo/testing';
import { ExerciseModel } from './exercise.js';
import { LanguageModel } from './language.js';
import { LessonModel } from './lesson.js';
import { ProgressModel } from './progress.js';
import { QuizAttemptModel } from './quiz-attempt.js';
import { UnitModel } from './unit.js';
import { UserModel } from './user.js';

describe('database learning record models', () => {
  let mongoHarness: MongoTestHarness | undefined;

  beforeAll(async () => {
    mongoHarness = await startMongoTestHarness(
      'lingo_learning_records_database_test',
    );
    await connectDatabase(mongoHarness.uri);

    await Promise.all([
      UserModel.init(),
      LanguageModel.init(),
      UnitModel.init(),
      LessonModel.init(),
      ExerciseModel.init(),
      QuizAttemptModel.init(),
      ProgressModel.init(),
    ]);
    await Promise.all([
      UserModel.syncIndexes(),
      LanguageModel.syncIndexes(),
      UnitModel.syncIndexes(),
      LessonModel.syncIndexes(),
      ExerciseModel.syncIndexes(),
      QuizAttemptModel.syncIndexes(),
      ProgressModel.syncIndexes(),
    ]);
  }, 180_000);

  beforeEach(async () => {
    await Promise.all([
      ProgressModel.deleteMany({}),
      QuizAttemptModel.deleteMany({}),
      ExerciseModel.deleteMany({}),
      LessonModel.deleteMany({}),
      UnitModel.deleteMany({}),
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

  async function createLearningFixture() {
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
    const unit = await UnitModel.create({
      languageId: language._id,
      title: 'Greetings',
      slug: 'greetings',
      order: 0,
    });
    const lesson = await LessonModel.create({
      languageId: language._id,
      unitId: unit._id,
      title: 'Morning Greetings',
      slug: 'morning-greetings',
      order: 0,
    });
    const exercise = await ExerciseModel.create({
      lessonId: lesson._id,
      type: 'multiple_choice',
      order: 0,
      prompt: { text: 'Choose the greeting.' },
    });

    return { learner, language, unit, lesson, exercise };
  }

  it('stores quiz attempts with expected defaults', async () => {
    const { learner, language, unit, lesson, exercise } =
      await createLearningFixture();

    const attempt = await QuizAttemptModel.create({
      learnerId: learner._id,
      languageId: language._id,
      unitId: unit._id,
      lessonId: lesson._id,
      exerciseIds: [exercise._id],
    });

    expect(attempt.status).toBe('in_progress');
    expect(attempt.attemptNumber).toBe(1);
    expect(attempt.answers).toHaveLength(0);
    expect(attempt.startedAt).toBeInstanceOf(Date);
  });

  it('validates quiz attempt bounds and score summaries', async () => {
    const { learner, language, lesson, exercise } =
      await createLearningFixture();

    await expect(
      QuizAttemptModel.create({
        learnerId: learner._id,
        languageId: language._id,
        lessonId: lesson._id,
        exerciseIds: [],
      }),
    ).rejects.toThrow();

    await expect(
      QuizAttemptModel.create({
        learnerId: learner._id,
        languageId: language._id,
        lessonId: lesson._id,
        exerciseIds: [exercise._id],
        scoreSummary: { score: 1, maxScore: 0, percentage: 100, passed: true },
      }),
    ).rejects.toThrow();
  });

  it('stores typed quiz attempt answers for Phase 05 scoring', async () => {
    const { learner, language, unit, lesson, exercise } =
      await createLearningFixture();

    const attempt = await QuizAttemptModel.create({
      learnerId: learner._id,
      languageId: language._id,
      unitId: unit._id,
      lessonId: lesson._id,
      exerciseIds: [exercise._id],
      answers: [
        {
          type: 'multiple_choice',
          exerciseId: exercise._id,
          selectedOptionIds: ['option-a'],
          submittedAt: new Date(),
        },
      ],
    });

    expect(attempt.answers[0]?.type).toBe('multiple_choice');
    expect(attempt.answers[0]?.selectedOptionIds).toEqual(['option-a']);

    await expect(
      QuizAttemptModel.create({
        learnerId: learner._id,
        languageId: language._id,
        lessonId: lesson._id,
        exerciseIds: [exercise._id],
        answers: [
          {
            type: 'ordering',
            exerciseId: exercise._id,
            orderedOptionIds: [],
          },
        ],
      }),
    ).rejects.toThrow();

    await expect(
      QuizAttemptModel.create({
        learnerId: learner._id,
        languageId: language._id,
        lessonId: lesson._id,
        exerciseIds: [exercise._id],
        attemptNumber: 2,
        answers: [
          {
            type: 'listening',
            exerciseId: exercise._id,
          },
        ],
      }),
    ).rejects.toThrow();

    await expect(
      QuizAttemptModel.create({
        learnerId: learner._id,
        languageId: language._id,
        lessonId: lesson._id,
        exerciseIds: [exercise._id],
        attemptNumber: 3,
        answers: [
          {
            type: 'text_input',
            exerciseId: exercise._id,
            response: 'Selam',
            selectedOptionIds: ['option-a'],
          },
        ],
      }),
    ).rejects.toThrow();
  });

  it('stores unique progress rollups per learner scope', async () => {
    const { learner, language, unit, lesson } = await createLearningFixture();

    await ProgressModel.create({
      learnerId: learner._id,
      languageId: language._id,
      unitId: unit._id,
      lessonId: lesson._id,
      scope: 'lesson',
      completionPercentage: 100,
      completedLessonCount: 1,
      totalLessonCount: 1,
      completedAt: new Date(),
    });

    await expect(
      ProgressModel.create({
        learnerId: learner._id,
        languageId: language._id,
        unitId: unit._id,
        lessonId: lesson._id,
        scope: 'lesson',
      }),
    ).rejects.toThrow();
  });

  it('supports learning record query patterns for later phases', async () => {
    const { learner, language, unit, lesson, exercise } =
      await createLearningFixture();

    await QuizAttemptModel.create({
      learnerId: learner._id,
      languageId: language._id,
      unitId: unit._id,
      lessonId: lesson._id,
      exerciseIds: [exercise._id],
      status: 'scored',
      scoreSummary: { score: 1, maxScore: 1, percentage: 100, passed: true },
      submittedAt: new Date(),
      scoredAt: new Date(),
    });
    await ProgressModel.create({
      learnerId: learner._id,
      languageId: language._id,
      unitId: unit._id,
      lessonId: lesson._id,
      scope: 'lesson',
      completionPercentage: 100,
      lastActivityAt: new Date(),
    });

    await expect(
      QuizAttemptModel.find({ learnerId: learner._id, status: 'scored' })
        .sort({ updatedAt: -1 })
        .exec(),
    ).resolves.toHaveLength(1);
    await expect(
      ProgressModel.find({ learnerId: learner._id })
        .sort({ lastActivityAt: -1 })
        .exec(),
    ).resolves.toHaveLength(1);
  });
});
