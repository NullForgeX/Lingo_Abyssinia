import type { ScoreSummary } from '@lingo/contracts';

export const lessonCompletionXp = 50;
export const perfectAttemptXp = 25;

export const badgeDefinitions = [
  {
    code: 'first-lesson',
    name: 'First Lesson',
    description: 'Awarded after completing the first lesson.',
    criteriaSummary: 'Complete one scored lesson attempt.',
    points: 25,
  },
  {
    code: 'perfect-score',
    name: 'Perfect Score',
    description: 'Awarded after scoring 100% on an assessment.',
    criteriaSummary: 'Earn a perfect score on a scored attempt.',
    points: 25,
  },
  {
    code: 'language-complete',
    name: 'Language Complete',
    description: 'Awarded after completing every published lesson in a language.',
    criteriaSummary: 'Reach 100% language completion.',
    points: 100,
  },
] as const;

export type BadgeCode = (typeof badgeDefinitions)[number]['code'];

export function calculateAssessmentXp(scoreSummary: ScoreSummary | null) {
  if (!scoreSummary) {
    return 0;
  }

  return Math.max(0, Math.round(scoreSummary.percentage));
}

export function calculateAttemptXp(scoreSummary: ScoreSummary | null) {
  const assessmentXp = calculateAssessmentXp(scoreSummary);
  const completionXp = scoreSummary ? lessonCompletionXp : 0;
  const bonusXp = scoreSummary?.percentage === 100 ? perfectAttemptXp : 0;

  return {
    assessmentXp,
    completionXp,
    bonusXp,
    totalXp: assessmentXp + completionXp + bonusXp,
  };
}

export function toActivityDateKey(value: Date | string) {
  return new Date(value).toISOString().slice(0, 10);
}

export function calculateStreakDays(activityDates: Array<Date | string>) {
  const dateKeys = Array.from(new Set(activityDates.map(toActivityDateKey))).sort();

  if (dateKeys.length === 0) {
    return {
      currentDays: 0,
      longestDays: 0,
      lastActivityDate: null,
    };
  }

  let longestDays = 1;
  let currentRun = 1;

  for (let index = 1; index < dateKeys.length; index += 1) {
    const previous = new Date(`${dateKeys[index - 1]}T00:00:00.000Z`);
    const current = new Date(`${dateKeys[index]}T00:00:00.000Z`);
    const dayDelta = Math.round(
      (current.getTime() - previous.getTime()) / 86_400_000,
    );

    currentRun = dayDelta === 1 ? currentRun + 1 : 1;
    longestDays = Math.max(longestDays, currentRun);
  }

  const lastActivityDate = dateKeys[dateKeys.length - 1]!;

  return {
    currentDays: currentRun,
    longestDays,
    lastActivityDate,
  };
}

export function calculateCompletionPercentage(completed: number, total: number) {
  if (total <= 0) {
    return 0;
  }

  return Number(((completed / total) * 100).toFixed(2));
}
