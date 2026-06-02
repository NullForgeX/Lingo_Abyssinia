import type {
  CertificateSummary,
  LearnerBadgeAward,
  Progress,
} from '@lingo/contracts';

type IdLike = { toString(): string } | string;
type DateLike = Date | string;

export type ProgressSource = {
  _id?: IdLike;
  id?: string;
  learnerId: IdLike;
  languageId: IdLike;
  unitId?: IdLike | null;
  lessonId?: IdLike | null;
  scope: Progress['scope'];
  completionPercentage: number;
  completedLessonCount: number;
  totalLessonCount: number;
  lastActivityAt?: DateLike | null;
  completedAt?: DateLike | null;
  deletedAt?: DateLike | null;
  createdAt: DateLike;
  updatedAt: DateLike;
};

export type BadgeAwardSource = {
  _id?: IdLike;
  id?: string;
  badgeId: IdLike;
  badge?: {
    _id?: IdLike;
    code: string;
    name: string;
    description?: string | null;
    criteriaSummary: string;
    points: number;
  };
  awardedAt: DateLike;
};

export type CertificateSource = {
  _id?: IdLike;
  id?: string;
  languageId: IdLike;
  unitId?: IdLike | null;
  status: CertificateSummary['status'];
  issuedAt?: DateLike | null;
  verification: {
    code: string;
    url?: string | null;
  };
  qualificationBasis: {
    completionPercentage: number;
  };
};

function idToString(value: IdLike | undefined) {
  return String(value);
}

function dateToIsoString(value: DateLike) {
  return value instanceof Date ? value.toISOString() : value;
}

function optionalDateToIsoString(value: DateLike | null | undefined) {
  return value ? dateToIsoString(value) : undefined;
}

function nullableDateToIsoString(value: DateLike | null | undefined) {
  return value ? dateToIsoString(value) : null;
}

export function toProgressDto(progress: ProgressSource): Progress {
  return {
    id: progress.id ?? idToString(progress._id),
    learnerId: idToString(progress.learnerId),
    languageId: idToString(progress.languageId),
    unitId: progress.unitId ? idToString(progress.unitId) : undefined,
    lessonId: progress.lessonId ? idToString(progress.lessonId) : undefined,
    scope: progress.scope,
    completionPercentage: progress.completionPercentage,
    completedLessonCount: progress.completedLessonCount,
    totalLessonCount: progress.totalLessonCount,
    lastActivityAt: nullableDateToIsoString(progress.lastActivityAt),
    completedAt: nullableDateToIsoString(progress.completedAt),
    createdAt: dateToIsoString(progress.createdAt),
    updatedAt: dateToIsoString(progress.updatedAt),
    deletedAt: optionalDateToIsoString(progress.deletedAt),
  };
}

export function toLearnerBadgeAwardDto(
  award: BadgeAwardSource,
): LearnerBadgeAward {
  return {
    id: award.id ?? idToString(award._id),
    badgeId: idToString(award.badge?._id ?? award.badgeId),
    code: award.badge?.code ?? 'unknown-badge',
    name: award.badge?.name ?? 'Badge',
    description: award.badge?.description ?? undefined,
    criteriaSummary: award.badge?.criteriaSummary ?? 'Awarded by the system.',
    points: award.badge?.points ?? 0,
    awardedAt: dateToIsoString(award.awardedAt),
  };
}

export function toCertificateSummaryDto(
  certificate: CertificateSource,
): CertificateSummary {
  return {
    id: certificate.id ?? idToString(certificate._id),
    languageId: idToString(certificate.languageId),
    unitId: certificate.unitId ? idToString(certificate.unitId) : undefined,
    status: certificate.status,
    issuedAt: nullableDateToIsoString(certificate.issuedAt),
    verificationCode: certificate.verification.code,
    verificationUrl: certificate.verification.url ?? undefined,
    completionPercentage: certificate.qualificationBasis.completionPercentage,
  };
}
