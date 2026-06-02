import type {
  DateWindowQuery,
  LearnerAttemptListQuery,
  LeaderboardQuery,
} from '@lingo/contracts';
import {
  BadgeModel,
  CertificateModel,
  LanguageModel,
  LessonModel,
  ProgressModel,
  QuizAttemptModel,
  UserBadgeModel,
  UserModel,
} from '@lingo/database';

import { eventBus, AppEventKeys } from '../../../lib/events/event-bus.js';
import { AppError } from '../../../lib/http/app-error.js';
import { toQuizAttemptDto, type QuizAttemptSource } from '../../assessment/services/assessment.dto.js';
import { toLearnerLanguageSummaryDto } from '../../curriculum/services/curriculum.dto.js';
import {
  badgeDefinitions,
  calculateAssessmentXp,
  calculateCompletionPercentage,
  calculateStreakDays,
  lessonCompletionXp,
  type BadgeCode,
} from './progress-rules.js';
import {
  toCertificateSummaryDto,
  toLearnerBadgeAwardDto,
  toProgressDto,
  type BadgeAwardSource,
  type CertificateSource,
  type ProgressSource,
} from './progress.dto.js';

type ScoredAttemptSource = {
  _id: { toString(): string };
  learnerId: { toString(): string };
  languageId: { toString(): string };
  unitId?: { toString(): string } | null;
  lessonId: { toString(): string };
  scoreSummary?: {
    percentage: number;
    score: number;
    maxScore: number;
    passed: boolean;
  } | null;
  scoredAt?: Date | string | null;
  updatedAt: Date | string;
};

type LessonSource = {
  _id: { toString(): string };
  languageId: { toString(): string };
  unitId: { toString(): string };
};

type BadgeSource = {
  _id: { toString(): string };
  code: string;
  name: string;
  description?: string | null;
  criteriaSummary: string;
  points: number;
};

type UserBadgeSource = {
  _id: { toString(): string };
  badgeId: BadgeSource | { toString(): string };
  awardedAt: Date | string;
};

function createNotFoundError(resourceName: string) {
  return new AppError(`${resourceName} was not found.`, {
    code: 'not_found',
    statusCode: 404,
  });
}

function getPagination(query: LearnerAttemptListQuery | LeaderboardQuery) {
  return {
    limit: query.pageSize,
    skip: (query.page - 1) * query.pageSize,
  };
}

function createPaginatedResult<TItem>(
  items: TItem[],
  totalItems: number,
  query: LearnerAttemptListQuery | LeaderboardQuery,
) {
  return {
    items,
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
  };
}

function toDate(value: Date | string | null | undefined) {
  return value ? new Date(value) : null;
}

function buildDateFilter(query: DateWindowQuery) {
  const range: Record<string, Date> = {};

  if (query.from) {
    range.$gte = new Date(query.from);
  }

  if (query.to) {
    range.$lte = new Date(query.to);
  }

  return Object.keys(range).length > 0 ? { scoredAt: range } : {};
}

async function ensureBadgeDefinitions() {
  await Promise.all(
    badgeDefinitions.map((badge) =>
      BadgeModel.updateOne(
        { code: badge.code },
        {
          $setOnInsert: {
            code: badge.code,
            name: badge.name,
            description: badge.description,
            criteriaSummary: badge.criteriaSummary,
            points: badge.points,
            status: 'active',
          },
        },
        { upsert: true },
      ),
    ),
  );
}

async function awardBadge(input: {
  learnerId: string;
  code: BadgeCode;
  sourceId: string;
  awardedAt: Date;
}) {
  await ensureBadgeDefinitions();

  const badge = await BadgeModel.findOne({
    code: input.code,
    status: 'active',
    deletedAt: null,
  }).lean();

  if (!badge) {
    return null;
  }

  const result = await UserBadgeModel.updateOne(
    {
      learnerId: input.learnerId,
      badgeId: badge._id,
      revokedAt: null,
      deletedAt: null,
    },
    {
      $setOnInsert: {
        learnerId: input.learnerId,
        badgeId: badge._id,
        awardedAt: input.awardedAt,
        awardSourceType: 'quiz_attempt',
        awardSourceId: input.sourceId,
      },
    },
    { upsert: true },
  );

  if (result.upsertedCount > 0) {
    eventBus.emit(AppEventKeys.BADGE_AWARDED, {
      userId: input.learnerId,
      badgeId: String(badge._id),
      badgeName: badge.name,
      timestamp: input.awardedAt.toISOString(),
    });
  }

  return badge as BadgeSource | null;
}

async function getPublishedLessons(filter: {
  languageId: string;
  unitId?: string | null;
}) {
  const lessons = await LessonModel.find({
    languageId: filter.languageId,
    ...(filter.unitId ? { unitId: filter.unitId } : {}),
    publishState: 'published',
    deletedAt: null,
  })
    .select({ _id: 1, languageId: 1, unitId: 1 })
    .lean();

  return lessons as LessonSource[];
}

async function getCompletedLessonIds(input: {
  learnerId: string;
  languageId: string;
  unitId?: string | null;
}) {
  const attempts = await QuizAttemptModel.find({
    learnerId: input.learnerId,
    languageId: input.languageId,
    ...(input.unitId ? { unitId: input.unitId } : {}),
    status: 'scored',
    deletedAt: null,
  })
    .select({ lessonId: 1 })
    .lean();

  return new Set(attempts.map((attempt) => String(attempt.lessonId)));
}

async function upsertProgress(input: {
  learnerId: string;
  languageId: string;
  unitId?: string | null;
  lessonId?: string | null;
  scope: 'language' | 'unit' | 'lesson';
  completedLessonCount: number;
  totalLessonCount: number;
  lastActivityAt: Date;
}) {
  const completionPercentage = calculateCompletionPercentage(
    input.completedLessonCount,
    input.totalLessonCount,
  );
  const completedAt =
    completionPercentage === 100 && input.totalLessonCount > 0
      ? input.lastActivityAt
      : null;

  await ProgressModel.updateOne(
    {
      learnerId: input.learnerId,
      languageId: input.languageId,
      unitId: input.unitId ?? null,
      lessonId: input.lessonId ?? null,
      scope: input.scope,
    },
    {
      $set: {
        completedLessonCount: input.completedLessonCount,
        totalLessonCount: input.totalLessonCount,
        completionPercentage,
        lastActivityAt: input.lastActivityAt,
        completedAt,
        deletedAt: null,
      },
    },
    { upsert: true, runValidators: true },
  );

  return ProgressModel.findOne({
    learnerId: input.learnerId,
    languageId: input.languageId,
    unitId: input.unitId ?? null,
    lessonId: input.lessonId ?? null,
    scope: input.scope,
  }).lean();
}

async function issueCertificateIfEligible(input: {
  learnerId: string;
  languageId: string;
  progressId: string;
  completedLessonCount: number;
  totalLessonCount: number;
  completionPercentage: number;
  issuedAt: Date;
}) {
  if (
    input.totalLessonCount === 0 ||
    input.completionPercentage < 100
  ) {
    return null;
  }

  const verificationCode = `LINGO-${input.languageId.slice(-6).toUpperCase()}-${input.learnerId
    .slice(-6)
    .toUpperCase()}`;

  const result = await CertificateModel.updateOne(
    {
      learnerId: input.learnerId,
      languageId: input.languageId,
      unitId: null,
      status: { $ne: 'revoked' },
      deletedAt: null,
    },
    {
      $setOnInsert: {
        learnerId: input.learnerId,
        languageId: input.languageId,
        unitId: null,
        status: 'issued',
        qualificationBasis: {
          languageId: input.languageId,
          unitId: null,
          progressId: input.progressId,
          completedLessonCount: input.completedLessonCount,
          totalLessonCount: input.totalLessonCount,
          completionPercentage: input.completionPercentage,
          summary: 'Completed every published lesson in the language.',
        },
        issuedAt: input.issuedAt,
        verification: {
          code: verificationCode,
        },
      },
    },
    { upsert: true, runValidators: true },
  );

  const certificate = await CertificateModel.findOne({
    learnerId: input.learnerId,
    languageId: input.languageId,
    unitId: null,
    status: 'issued',
    deletedAt: null,
  }).lean();

  if (certificate && result.upsertedCount > 0) {
    eventBus.emit(AppEventKeys.CERTIFICATE_ISSUED, {
      userId: input.learnerId,
      certificateId: String(certificate._id),
      languageId: input.languageId,
      timestamp: input.issuedAt.toISOString(),
    });
  }

  return certificate;
}

export async function processScoredAttemptProgress(attemptId: string) {
  const attempt = await QuizAttemptModel.findOne({
    _id: attemptId,
    status: 'scored',
    deletedAt: null,
  }).lean();

  if (!attempt) {
    throw createNotFoundError('Attempt');
  }

  const scoredAttempt = attempt as ScoredAttemptSource;
  const learnerId = String(scoredAttempt.learnerId);
  const languageId = String(scoredAttempt.languageId);
  const unitId = scoredAttempt.unitId ? String(scoredAttempt.unitId) : null;
  const lessonId = String(scoredAttempt.lessonId);
  const activityAt =
    toDate(scoredAttempt.scoredAt) ?? toDate(scoredAttempt.updatedAt) ?? new Date();

  eventBus.emit(AppEventKeys.QUIZ_RESULT, {
    userId: learnerId,
    attemptId: String(scoredAttempt._id),
    lessonId,
    percentage: scoredAttempt.scoreSummary?.percentage ?? 0,
    passed: scoredAttempt.scoreSummary?.passed ?? false,
    timestamp: activityAt.toISOString(),
  });

  await upsertProgress({
    learnerId,
    languageId,
    unitId,
    lessonId,
    scope: 'lesson',
    completedLessonCount: 1,
    totalLessonCount: 1,
    lastActivityAt: activityAt,
  });

  if (unitId) {
    const unitLessons = await getPublishedLessons({ languageId, unitId });
    const completedUnitLessonIds = await getCompletedLessonIds({
      learnerId,
      languageId,
      unitId,
    });

    await upsertProgress({
      learnerId,
      languageId,
      unitId,
      scope: 'unit',
      completedLessonCount: unitLessons.filter((lesson) =>
        completedUnitLessonIds.has(String(lesson._id)),
      ).length,
      totalLessonCount: unitLessons.length,
      lastActivityAt: activityAt,
    });
  }

  const languageLessons = await getPublishedLessons({ languageId });
  const completedLanguageLessonIds = await getCompletedLessonIds({
    learnerId,
    languageId,
  });
  const languageProgress = await upsertProgress({
    learnerId,
    languageId,
    scope: 'language',
    completedLessonCount: languageLessons.filter((lesson) =>
      completedLanguageLessonIds.has(String(lesson._id)),
    ).length,
    totalLessonCount: languageLessons.length,
    lastActivityAt: activityAt,
  });

  await awardBadge({
    learnerId,
    code: 'first-lesson',
    sourceId: String(scoredAttempt._id),
    awardedAt: activityAt,
  });

  if (scoredAttempt.scoreSummary?.percentage === 100) {
    await awardBadge({
      learnerId,
      code: 'perfect-score',
      sourceId: String(scoredAttempt._id),
      awardedAt: activityAt,
    });
  }

  if (languageProgress && languageProgress.completionPercentage === 100) {
    await awardBadge({
      learnerId,
      code: 'language-complete',
      sourceId: String(scoredAttempt._id),
      awardedAt: activityAt,
    });
    await issueCertificateIfEligible({
      learnerId,
      languageId,
      progressId: String(languageProgress._id),
      completedLessonCount: languageProgress.completedLessonCount,
      totalLessonCount: languageProgress.totalLessonCount,
      completionPercentage: languageProgress.completionPercentage,
      issuedAt: activityAt,
    });
  }
}

export async function listLearnerProgress(learnerId: string) {
  const progress = await ProgressModel.find({
    learnerId,
    deletedAt: null,
  })
    .sort({ scope: 1, updatedAt: -1 })
    .lean();

  return progress.map((item) => toProgressDto(item as ProgressSource));
}

export async function listLearnerBadges(
  learnerId: string,
  query: LearnerAttemptListQuery,
) {
  const { limit, skip } = getPagination(query);
  const filter = {
    learnerId,
    revokedAt: null,
    deletedAt: null,
  };
  const [awards, totalItems] = await Promise.all([
    UserBadgeModel.find(filter)
      .populate<{ badgeId: BadgeSource }>('badgeId')
      .sort({ awardedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    UserBadgeModel.countDocuments(filter),
  ]);

  return createPaginatedResult(
    awards.map((award) => {
      const typedAward = award as unknown as UserBadgeSource;

      return toLearnerBadgeAwardDto({
        ...typedAward,
        badge: typedAward.badgeId as BadgeSource,
      } as BadgeAwardSource);
    }),
    totalItems,
    query,
  );
}

export async function listLearnerCertificates(
  learnerId: string,
  query: LearnerAttemptListQuery,
) {
  const { limit, skip } = getPagination(query);
  const filter = {
    learnerId,
    deletedAt: null,
  };
  const [certificates, totalItems] = await Promise.all([
    CertificateModel.find(filter)
      .sort({ issuedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CertificateModel.countDocuments(filter),
  ]);

  return createPaginatedResult(
    certificates.map((certificate) =>
      toCertificateSummaryDto(certificate as CertificateSource),
    ),
    totalItems,
    query,
  );
}

export async function getLearnerCertificate(
  learnerId: string,
  certificateId: string,
) {
  const certificate = await CertificateModel.findOne({
    _id: certificateId,
    learnerId,
    deletedAt: null,
  }).lean();

  if (!certificate) {
    throw createNotFoundError('Certificate');
  }

  return toCertificateSummaryDto(certificate as CertificateSource);
}

export async function getLearnerDashboard(learnerId: string) {
  const [progress, attempts, badges, certificates, user] = await Promise.all([
    ProgressModel.find({ learnerId, deletedAt: null })
      .sort({ updatedAt: -1 })
      .limit(500)
      .lean(),
    QuizAttemptModel.find({ learnerId, deletedAt: null })
      .sort({ updatedAt: -1, _id: -1 })
      .limit(1000)
      .lean(),
    UserBadgeModel.find({ learnerId, revokedAt: null, deletedAt: null })
      .populate<{ badgeId: BadgeSource }>('badgeId')
      .sort({ awardedAt: -1, _id: -1 })
      .limit(20)
      .lean(),
    CertificateModel.find({ learnerId, deletedAt: null })
      .sort({ issuedAt: -1, createdAt: -1 })
      .limit(20)
      .lean(),
    UserModel.findById(learnerId).lean(),
  ]);
  const scoredAttempts = attempts.filter(
    (attempt) => attempt.status === 'scored' && attempt.scoreSummary,
  );
  const assessmentXp = scoredAttempts.reduce(
    (total, attempt) => total + calculateAssessmentXp(attempt.scoreSummary),
    0,
  );
  const lessonXp = scoredAttempts.length * lessonCompletionXp;
  const badgeXp = badges.reduce(
    (total, award) =>
      total +
      (((award as { badgeId?: { points?: number } }).badgeId?.points ?? 0) as number),
    0,
  );

  const lessonIds = [
    ...new Set([
      ...attempts.slice(0, 10).map((a) => a.lessonId?.toString()).filter(Boolean),
      ...progress.map((p) => p.lessonId?.toString()).filter(Boolean),
    ]),
  ];
  const languageIds = [
    ...new Set([
      ...attempts.slice(0, 10).map((a) => a.languageId?.toString()).filter(Boolean),
      ...progress.map((p) => p.languageId?.toString()).filter(Boolean),
    ]),
  ];

  const [lessons, languages, prefLang] = await Promise.all([
    LessonModel.find({ _id: { $in: lessonIds } }, { title: 1 }).lean(),
    LanguageModel.find({ _id: { $in: languageIds } }, { name: 1 }).lean(),
    user?.preferredLanguageId
      ? LanguageModel.findOne({
          _id: user.preferredLanguageId,
          status: 'active',
          deletedAt: null,
        }).lean()
      : null,
  ]);

  const preferredLanguage = prefLang ? toLearnerLanguageSummaryDto(prefLang as any) : null;

  const lessonMap = new Map<string, string>(
    lessons.map((l) => [l._id.toString(), l.title]),
  );
  const languageMap = new Map<string, string>(
    languages.map((l) => [l._id.toString(), l.name]),
  );

  return {
    learnerId,
    generatedAt: new Date().toISOString(),
    preferredLanguage,
    xp: {
      totalXp: assessmentXp + lessonXp + badgeXp,
      lessonCompletionXp: lessonXp,
      assessmentXp,
      badgeXp,
    },
    streak: calculateStreakDays(
      scoredAttempts
        .map((attempt) => attempt.scoredAt ?? attempt.updatedAt)
        .filter(Boolean) as Array<Date | string>,
    ),
    progress: progress.map((item) => {
      const dto = toProgressDto(item as ProgressSource);
      return {
        ...dto,
        lessonTitle: dto.lessonId ? lessonMap.get(dto.lessonId) : undefined,
        languageName: languageMap.get(dto.languageId),
      };
    }),
    recentAttempts: attempts
      .slice(0, 10)
      .map((attempt) => {
        const dto = toQuizAttemptDto(attempt as QuizAttemptSource);
        return {
          ...dto,
          lessonTitle: lessonMap.get(dto.lessonId),
          languageName: languageMap.get(dto.languageId),
        };
      }),
    badges: badges.map((award) => {
      const typedAward = award as unknown as UserBadgeSource;

      return toLearnerBadgeAwardDto({
        ...typedAward,
        badge: typedAward.badgeId as BadgeSource,
      } as BadgeAwardSource);
    }),
    certificates: certificates.map((certificate) =>
      toCertificateSummaryDto(certificate as CertificateSource),
    ),
  };
}

const LEADERBOARD_LEARNER_SCAN_CAP = 1_000;

export async function getLeaderboard(query: LeaderboardQuery) {
  const { limit, skip } = getPagination(query);
  const learnerIds = await UserModel.find({
    role: 'learner',
    status: 'active',
  })
    .select({ _id: 1, displayName: 1, email: 1 })
    .sort({ _id: -1 })
    .limit(LEADERBOARD_LEARNER_SCAN_CAP)
    .lean();
  const rows = await Promise.all(
    learnerIds.map(async (learner) => {
      const filter = {
        learnerId: learner._id,
        ...(query.languageId ? { languageId: query.languageId } : {}),
        status: 'scored',
        deletedAt: null,
      };
      const [attempts, progressCount, badgeCount] = await Promise.all([
        QuizAttemptModel.find(filter).select({ scoreSummary: 1 }).lean(),
        ProgressModel.countDocuments({
          learnerId: learner._id,
          ...(query.languageId ? { languageId: query.languageId } : {}),
          scope: 'lesson',
          completionPercentage: 100,
          deletedAt: null,
        }),
        UserBadgeModel.countDocuments({
          learnerId: learner._id,
          revokedAt: null,
          deletedAt: null,
        }),
      ]);
      const assessmentXp = attempts.reduce(
        (total, attempt) => total + calculateAssessmentXp(attempt.scoreSummary),
        0,
      );

      return {
        learnerId: String(learner._id),
        displayName: learner.displayName ?? learner.email.split('@')[0] ?? 'Learner',
        totalXp: assessmentXp + attempts.length * lessonCompletionXp,
        completedLessonCount: progressCount,
        badgeCount,
      };
    }),
  );
  const rankedRows = rows
    .sort((left, right) => right.totalXp - left.totalXp)
    .map((row, index) => ({ rank: index + 1, ...row }));

  return createPaginatedResult(
    rankedRows.slice(skip, skip + limit),
    rankedRows.length,
    query,
  );
}

export async function getStaffProgressReport(query: DateWindowQuery) {
  const attemptFilter = {
    status: 'scored',
    deletedAt: null,
    ...(query.languageId ? { languageId: query.languageId } : {}),
    ...(query.unitId ? { unitId: query.unitId } : {}),
    ...buildDateFilter(query),
  };
  const [totalLearners, attempts, progress, certificatesIssued] =
    await Promise.all([
      UserModel.countDocuments({ role: 'learner', status: 'active' }),
      QuizAttemptModel.find(attemptFilter)
        .select({ learnerId: 1, lessonId: 1, scoreSummary: 1 })
        .lean(),
      ProgressModel.find({
        scope: query.unitId ? 'unit' : 'language',
        deletedAt: null,
        ...(query.languageId ? { languageId: query.languageId } : {}),
        ...(query.unitId ? { unitId: query.unitId } : {}),
      })
        .select({ learnerId: 1, completionPercentage: 1, completedLessonCount: 1 })
        .lean(),
      CertificateModel.countDocuments({
        status: 'issued',
        deletedAt: null,
        ...(query.languageId ? { languageId: query.languageId } : {}),
      }),
    ]);
  const activeLearners = new Set([
    ...attempts.map((attempt) => String(attempt.learnerId)),
    ...progress.map((item) => String(item.learnerId)),
  ]).size;
  const completedLessons = progress.reduce(
    (total, item) => total + (item.completedLessonCount ?? 0),
    0,
  );
  const average = (values: number[]) =>
    values.length === 0
      ? null
      : Number(
          (values.reduce((total, value) => total + value, 0) / values.length).toFixed(2),
        );

  return {
    generatedAt: new Date().toISOString(),
    totalLearners,
    activeLearners,
    completedLessons,
    averageCompletionPercentage: average(
      progress.map((item) => item.completionPercentage),
    ),
    averageAssessmentPercentage: average(
      attempts
        .map((attempt) => attempt.scoreSummary?.percentage)
        .filter((value): value is number => typeof value === 'number'),
    ),
    certificatesIssued,
  };
}
