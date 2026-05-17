import { describe, expect, it } from 'vitest';

import {
  calculateAttemptXp,
  calculateCompletionPercentage,
  calculateStreakDays,
} from './progress-rules.js';

describe('progress rules', () => {
  it('calculates deterministic attempt XP', () => {
    expect(
      calculateAttemptXp({
        score: 4,
        maxScore: 5,
        percentage: 80,
        passed: false,
      }),
    ).toEqual({
      assessmentXp: 80,
      completionXp: 50,
      bonusXp: 0,
      totalXp: 130,
    });

    expect(
      calculateAttemptXp({
        score: 5,
        maxScore: 5,
        percentage: 100,
        passed: true,
      }).totalXp,
    ).toBe(175);
  });

  it('calculates streaks from unique activity days', () => {
    expect(
      calculateStreakDays([
        '2026-04-18T10:00:00.000Z',
        '2026-04-18T12:00:00.000Z',
        '2026-04-19T12:00:00.000Z',
        '2026-04-21T12:00:00.000Z',
      ]),
    ).toEqual({
      currentDays: 1,
      longestDays: 2,
      lastActivityDate: '2026-04-21',
    });
  });

  it('rounds completion percentages and handles empty totals', () => {
    expect(calculateCompletionPercentage(2, 3)).toBe(66.67);
    expect(calculateCompletionPercentage(0, 0)).toBe(0);
  });
});
