import { describe, expect, it } from 'vitest';

import {
  AssessmentScoringError,
  normalizeTextAnswer,
  scoreExercise,
  scoreListening,
  scoreMatching,
  scoreMultipleChoice,
  scoreOrdering,
  scoreTextInput,
  type ScorableExercise,
} from './scoring.service.js';

const exerciseId = '6804d0f4f89d4b82ce0f8b05';

function createExercise(
  overrides: Partial<ScorableExercise> = {},
): ScorableExercise {
  return {
    id: exerciseId,
    type: 'multiple_choice',
    options: [
      { id: 'a' },
      { id: 'b' },
      { id: 'c' },
      { id: 'left-hello' },
      { id: 'right-selam' },
      { id: 'left-thanks' },
      { id: 'right-amesegenallo' },
      { id: 'right-ciao' },
    ],
    scoring: {
      maxScore: 1,
      correctOptionIds: ['a'],
      acceptedAnswers: ['Selam'],
    },
    explanation: 'Selam is a common greeting.',
    ...overrides,
  };
}

describe('assessment scoring service', () => {
  it('scores multiple-choice answers with exact set matching', () => {
    const exercise = createExercise({
      scoring: { maxScore: 2, correctOptionIds: ['a', 'b'] },
    });

    const correct = scoreMultipleChoice(exercise, {
      type: 'multiple_choice',
      exerciseId,
      selectedOptionIds: ['b', 'a'],
    });
    const partial = scoreMultipleChoice(exercise, {
      type: 'multiple_choice',
      exerciseId,
      selectedOptionIds: ['a'],
    });

    expect(correct.scoreSummary).toMatchObject({
      score: 2,
      maxScore: 2,
      percentage: 100,
      passed: true,
    });
    expect(correct.feedback.correctOptionIds).toEqual(['a', 'b']);
    expect(partial.scoreSummary.score).toBe(0);
    expect(partial.scoreSummary.passed).toBe(false);
  });

  it('rejects invalid multiple-choice submissions before scoring', () => {
    const exercise = createExercise();

    expect(() =>
      scoreMultipleChoice(exercise, {
        type: 'multiple_choice',
        exerciseId,
        selectedOptionIds: ['missing'],
      }),
    ).toThrow(AssessmentScoringError);

    expect(() =>
      scoreMultipleChoice(exercise, {
        type: 'multiple_choice',
        exerciseId,
        selectedOptionIds: ['a', 'a'],
      }),
    ).toThrow(AssessmentScoringError);
  });

  it('scores matching answers one point per correct pair', () => {
    const exercise = createExercise({
      type: 'matching',
      scoring: {
        correctOptionIds: [
          'left-hello:right-selam',
          'left-thanks:right-amesegenallo',
        ],
      },
    });

    const result = scoreMatching(exercise, {
      type: 'matching',
      exerciseId,
      pairs: [
        { leftOptionId: 'left-hello', rightOptionId: 'right-selam' },
        { leftOptionId: 'left-thanks', rightOptionId: 'right-ciao' },
      ],
    });

    expect(result.scoreSummary).toMatchObject({
      score: 1,
      maxScore: 2,
      percentage: 50,
      correctCount: 1,
      totalCount: 2,
    });
  });

  it('rejects invalid matching submissions before scoring', () => {
    const exercise = createExercise({
      type: 'matching',
      scoring: {
        correctOptionIds: [
          'left-hello:right-selam',
          'left-thanks:right-amesegenallo',
        ],
      },
    });

    expect(() =>
      scoreMatching(exercise, {
        type: 'matching',
        exerciseId,
        pairs: [
          { leftOptionId: 'left-hello', rightOptionId: 'right-selam' },
          { leftOptionId: 'left-thanks', rightOptionId: 'right-selam' },
        ],
      }),
    ).toThrow(AssessmentScoringError);

    expect(() =>
      scoreMatching(exercise, {
        type: 'matching',
        exerciseId,
        pairs: [
          { leftOptionId: 'left-hello', rightOptionId: 'right-selam' },
          { leftOptionId: 'missing-left', rightOptionId: 'right-amesegenallo' },
        ],
      }),
    ).toThrow(AssessmentScoringError);
  });

  it('rejects ambiguous matching scoring configuration', () => {
    const exercise = createExercise({
      type: 'matching',
      scoring: {
        correctOptionIds: ['left-hello:right-selam', 'left-thanks:right-selam'],
      },
    });

    expect(() =>
      scoreMatching(exercise, {
        type: 'matching',
        exerciseId,
        pairs: [
          { leftOptionId: 'left-hello', rightOptionId: 'right-selam' },
          { leftOptionId: 'left-thanks', rightOptionId: 'right-selam' },
        ],
      }),
    ).toThrow(AssessmentScoringError);
  });

  it('scores listening answers from selected options or normalized text', () => {
    const exercise = createExercise({
      type: 'listening',
      scoring: {
        maxScore: 1,
        correctOptionIds: ['a'],
        acceptedAnswers: ['Selam neh'],
      },
    });

    const selected = scoreListening(exercise, {
      type: 'listening',
      exerciseId,
      selectedOptionIds: ['a'],
    });
    const text = scoreListening(exercise, {
      type: 'listening',
      exerciseId,
      response: '  SELAM   NEH ',
    });

    expect(selected.scoreSummary.passed).toBe(true);
    expect(text.normalizedAnswer).toMatchObject({
      type: 'listening',
      response: 'selam neh',
    });
    expect(text.scoreSummary.passed).toBe(true);
  });

  it('scores text input with whitespace and case normalization without corrupting Ethiopic text', () => {
    const exercise = createExercise({
      type: 'text_input',
      scoring: {
        maxScore: 1,
        acceptedAnswers: ['ሰላም ነው'],
      },
    });

    const result = scoreTextInput(exercise, {
      type: 'text_input',
      exerciseId,
      response: '  ሰላም   ነው ',
    });

    expect(result.normalizedAnswer).toMatchObject({
      type: 'text_input',
      response: 'ሰላም ነው',
    });
    expect(result.scoreSummary.passed).toBe(true);
    expect(normalizeTextAnswer('  HELLO   ሰላም ')).toBe('hello ሰላም');
  });

  it('scores ordering by exact sequence', () => {
    const exercise = createExercise({
      type: 'ordering',
      scoring: {
        maxScore: 3,
        correctOptionIds: ['a', 'b', 'c'],
      },
    });

    const correct = scoreOrdering(exercise, {
      type: 'ordering',
      exerciseId,
      orderedOptionIds: ['a', 'b', 'c'],
    });
    const wrongOrder = scoreOrdering(exercise, {
      type: 'ordering',
      exerciseId,
      orderedOptionIds: ['b', 'a', 'c'],
    });

    expect(correct.scoreSummary).toMatchObject({ score: 3, percentage: 100 });
    expect(wrongOrder.scoreSummary).toMatchObject({ score: 0, percentage: 0 });
  });

  it('dispatches by exercise type and rejects mismatched answers', () => {
    const exercise = createExercise({ type: 'text_input' });

    expect(
      scoreExercise(exercise, {
        type: 'text_input',
        exerciseId,
        response: 'selam',
      }).scoreSummary.passed,
    ).toBe(true);

    expect(() =>
      scoreExercise(exercise, {
        type: 'multiple_choice',
        exerciseId,
        selectedOptionIds: ['a'],
      }),
    ).toThrow(AssessmentScoringError);
  });
});
