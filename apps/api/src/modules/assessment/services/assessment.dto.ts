import type {
  ExerciseFeedback,
  QuizAttempt,
  SubmittedAnswer,
} from '@lingo/contracts';

type IdLike = { toString(): string } | string;
type DateLike = Date | string;

type ScoreSummarySource = {
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  correctCount?: number | null;
  totalCount?: number | null;
};

export type QuizAttemptSource = {
  _id?: IdLike;
  id?: string;
  learnerId: IdLike;
  languageId: IdLike;
  unitId?: IdLike | null;
  lessonId: IdLike;
  exerciseIds: IdLike[];
  attemptNumber: number;
  status: QuizAttempt['status'];
  answers?: SubmittedAnswer[] | null;
  scoreSummary?: ScoreSummarySource | null;
  feedback?: ExerciseFeedback[] | null;
  startedAt: DateLike;
  submittedAt?: DateLike | null;
  scoredAt?: DateLike | null;
  deletedAt?: DateLike | null;
  createdAt: DateLike;
  updatedAt: DateLike;
};

function idToString(value: IdLike | undefined) {
  return String(value);
}

function dateToIsoString(value: DateLike) {
  return value instanceof Date ? value.toISOString() : value;
}

function nullableDateToIsoString(value: DateLike | null | undefined) {
  return value ? dateToIsoString(value) : null;
}

function optionalNullableDateToIsoString(value: DateLike | null | undefined) {
  return value ? dateToIsoString(value) : undefined;
}

function mapSubmittedAnswer(answer: SubmittedAnswer): SubmittedAnswer {
  if (!answer.submittedAt) {
    return answer;
  }

  return {
    ...answer,
    submittedAt: dateToIsoString(answer.submittedAt as DateLike),
  };
}

function mapFeedbackSubmittedAnswer(answer: SubmittedAnswer) {
  const { submittedAt: _submittedAt, ...submittedAnswer } =
    mapSubmittedAnswer(answer);

  return submittedAnswer;
}

function mapFeedback(feedback: ExerciseFeedback[] | null | undefined) {
  return (feedback ?? []).map((item) => ({
    ...item,
    exerciseId: idToString(item.exerciseId),
    submittedAnswer: mapFeedbackSubmittedAnswer(
      item.submittedAnswer as SubmittedAnswer,
    ),
  }));
}

function mapScoreSummary(scoreSummary: ScoreSummarySource | null | undefined) {
  if (!scoreSummary) {
    return null;
  }

  return {
    score: scoreSummary.score,
    maxScore: scoreSummary.maxScore,
    percentage: scoreSummary.percentage,
    passed: scoreSummary.passed,
    correctCount: scoreSummary.correctCount ?? undefined,
    totalCount: scoreSummary.totalCount ?? undefined,
  };
}

export function toQuizAttemptDto(attempt: QuizAttemptSource): QuizAttempt {
  return {
    id: attempt.id ?? idToString(attempt._id),
    createdAt: dateToIsoString(attempt.createdAt),
    updatedAt: dateToIsoString(attempt.updatedAt),
    deletedAt: optionalNullableDateToIsoString(attempt.deletedAt),
    learnerId: idToString(attempt.learnerId),
    languageId: idToString(attempt.languageId),
    unitId: attempt.unitId ? idToString(attempt.unitId) : undefined,
    lessonId: idToString(attempt.lessonId),
    exerciseIds: attempt.exerciseIds.map(idToString),
    attemptNumber: attempt.attemptNumber,
    status: attempt.status,
    answers: (attempt.answers ?? []).map(mapSubmittedAnswer),
    scoreSummary: mapScoreSummary(attempt.scoreSummary),
    startedAt: dateToIsoString(attempt.startedAt),
    submittedAt: nullableDateToIsoString(attempt.submittedAt),
    scoredAt: nullableDateToIsoString(attempt.scoredAt),
  };
}

export function toQuizAttemptResultDto(attempt: QuizAttemptSource) {
  return {
    attempt: toQuizAttemptDto(attempt),
    feedback: mapFeedback(attempt.feedback),
  };
}
