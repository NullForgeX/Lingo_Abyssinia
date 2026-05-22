import {
  AuditLogModel,
  AuthTokenModel,
  BadgeModel,
  CertificateModel,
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
  UserBadgeModel,
  UserModel,
  connectDatabase,
  disconnectDatabase,
} from '@lingo/database';
import { startMongoTestHarness, type MongoTestHarness } from '@lingo/testing';

export const originalEnv = { ...process.env };

export function applyTestEnv(databaseUrl: string) {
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

export async function clearAllCollections() {
  await Promise.all([
    AuditLogModel.deleteMany({}),
    AuthTokenModel.deleteMany({}),
    BadgeModel.deleteMany({}),
    CertificateModel.deleteMany({}),
    ExerciseModel.deleteMany({}),
    ForumPostModel.deleteMany({}),
    ForumThreadModel.deleteMany({}),
    LanguageModel.deleteMany({}),
    LessonModel.deleteMany({}),
    NotificationModel.deleteMany({}),
    ProgressModel.deleteMany({}),
    QuizAttemptModel.deleteMany({}),
    SessionModel.deleteMany({}),
    UnitModel.deleteMany({}),
    UserBadgeModel.deleteMany({}),
    UserModel.deleteMany({}),
  ]);
}

export async function startSharedTestHarness(databaseName: string) {
  const harness = await startMongoTestHarness(databaseName);
  applyTestEnv(harness.uri);
  await connectDatabase(harness.uri);

  await Promise.all([
    AuditLogModel.init(),
    AuthTokenModel.init(),
    BadgeModel.init(),
    CertificateModel.init(),
    ExerciseModel.init(),
    ForumPostModel.init(),
    ForumThreadModel.init(),
    LanguageModel.init(),
    LessonModel.init(),
    NotificationModel.init(),
    ProgressModel.init(),
    QuizAttemptModel.init(),
    SessionModel.init(),
    UnitModel.init(),
    UserBadgeModel.init(),
    UserModel.init(),
  ]);
  await Promise.all([
    AuditLogModel.syncIndexes(),
    AuthTokenModel.syncIndexes(),
    BadgeModel.syncIndexes(),
    CertificateModel.syncIndexes(),
    ExerciseModel.syncIndexes(),
    ForumPostModel.syncIndexes(),
    ForumThreadModel.syncIndexes(),
    LanguageModel.syncIndexes(),
    LessonModel.syncIndexes(),
    NotificationModel.syncIndexes(),
    ProgressModel.syncIndexes(),
    QuizAttemptModel.syncIndexes(),
    SessionModel.syncIndexes(),
    UnitModel.syncIndexes(),
    UserBadgeModel.syncIndexes(),
    UserModel.syncIndexes(),
  ]);

  return harness;
}

export async function stopSharedTestHarness(harness: MongoTestHarness | undefined) {
  await disconnectDatabase();
  if (harness) {
    await harness.stop();
  }
  process.env = originalEnv;
}

export type { MongoTestHarness };
