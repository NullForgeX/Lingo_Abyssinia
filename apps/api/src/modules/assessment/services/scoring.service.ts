import type {
  ExerciseFeedback,
  LearnerAnswerSubmission,
  ScoreSummary,
} from '@lingo/contracts';
import type { ExerciseType } from '@lingo/contracts';

export class AssessmentScoringError extends Error {
  readonly code = 'assessment_scoring_error';

  constructor(message: string) {
    super(message);
    this.name = 'AssessmentScoringError';
  }
}

type ExerciseOption = {
  id: string;
};

type ExerciseScoring = {
  maxScore?: number;
  correctOptionIds?: string[];
  acceptedAnswers?: string[];
};

export type ScorableExercise = {
  id: string;
  type: ExerciseType;
  options?: ExerciseOption[] | null;
  scoring?: ExerciseScoring | null;
  explanation?: string | null;
};

export type ExerciseScoreResult = {
  normalizedAnswer: LearnerAnswerSubmission;
  feedback: ExerciseFeedback;
  scoreSummary: ScoreSummary;
};

type ScoreParts = {
  normalizedAnswer: LearnerAnswerSubmission;
  score: number;
  maxScore: number;
  correctCount: number;
  totalCount: number;
  correctOptionIds?: string[];
  acceptedAnswers?: string[];
};

function getExerciseId(exercise: ScorableExercise) {
  return exercise.id;
}

function getOptionIds(exercise: ScorableExercise) {
  return new Set((exercise.options ?? []).map((option) => option.id));
}

function getMaxScore(exercise: ScorableExercise) {
  return exercise.scoring?.maxScore ?? 1;
}

function getCorrectOptionIds(exercise: ScorableExercise) {
  return exercise.scoring?.correctOptionIds ?? [];
}

function getAcceptedAnswers(exercise: ScorableExercise) {
  return exercise.scoring?.acceptedAnswers ?? [];
}

function ensureExerciseHasScoring(exercise: ScorableExercise) {
  if (!exercise.scoring) {
    throw new AssessmentScoringError(
      'Exercise scoring configuration is required.',
    );
  }
}

function ensureAnswerMatchesExercise(
  exercise: ScorableExercise,
  answer: LearnerAnswerSubmission,
) {
  if (answer.exerciseId !== getExerciseId(exercise)) {
    throw new AssessmentScoringError(
      'Submitted answer exerciseId does not match exercise.',
    );
  }

  if (answer.type !== exercise.type) {
    throw new AssessmentScoringError(
      'Submitted answer type does not match exercise type.',
    );
  }
}

function ensureKnownOptionIds(
  exercise: ScorableExercise,
  optionIds: string[],
  fieldName: string,
) {
  const knownOptionIds = getOptionIds(exercise);

  for (const optionId of optionIds) {
    if (!knownOptionIds.has(optionId)) {
      throw new AssessmentScoringError(
        `${fieldName} contains an unknown option id.`,
      );
    }
  }
}

function ensureNoDuplicates(values: string[], fieldName: string) {
  const seen = new Set<string>();

  for (const value of values) {
    if (seen.has(value)) {
      throw new AssessmentScoringError(
        `${fieldName} contains a duplicate value.`,
      );
    }

    seen.add(value);
  }
}

function normalizeOptionIds(optionIds: string[]) {
  return optionIds.map((optionId) => optionId.trim());
}

export function normalizeTextAnswer(answer: string) {
  return answer.trim().replace(/\s+/g, ' ').toLowerCase();
}

function areSetsEqual(leftValues: string[], rightValues: string[]) {
  if (leftValues.length !== rightValues.length) {
    return false;
  }

  const rightSet = new Set(rightValues);

  return leftValues.every((value) => rightSet.has(value));
}

function createScoreSummary(input: {
  score: number;
  maxScore: number;
  correctCount: number;
  totalCount: number;
}): ScoreSummary {
  const percentage =
    input.maxScore === 0
      ? 0
      : Number(((input.score / input.maxScore) * 100).toFixed(2));

  return {
    score: input.score,
    maxScore: input.maxScore,
    percentage,
    passed: input.score === input.maxScore,
    correctCount: input.correctCount,
    totalCount: input.totalCount,
  };
}

function createResult(
  exercise: ScorableExercise,
  parts: ScoreParts,
): ExerciseScoreResult {
  const scoreSummary = createScoreSummary({
    score: parts.score,
    maxScore: parts.maxScore,
    correctCount: parts.correctCount,
    totalCount: parts.totalCount,
  });

  return {
    normalizedAnswer: parts.normalizedAnswer,
    scoreSummary,
    feedback: {
      exerciseId: getExerciseId(exercise),
      type: exercise.type,
      submittedAnswer: parts.normalizedAnswer,
      isCorrect: scoreSummary.passed,
      score: scoreSummary.score,
      maxScore: scoreSummary.maxScore,
      percentage: scoreSummary.percentage,
      correctOptionIds: parts.correctOptionIds,
      acceptedAnswers: parts.acceptedAnswers,
      explanation: exercise.explanation ?? undefined,
    },
  };
}

function parseCorrectPairs(exercise: ScorableExercise) {
  const correctPairs = getCorrectOptionIds(exercise).map((pairKey) => {
    const [leftOptionId, rightOptionId, extra] = pairKey.split(':');

    if (!leftOptionId || !rightOptionId || extra !== undefined) {
      throw new AssessmentScoringError(
        'Matching scoring correctOptionIds must use leftOptionId:rightOptionId entries.',
      );
    }

    return {
      leftOptionId: leftOptionId.trim(),
      rightOptionId: rightOptionId.trim(),
      key: `${leftOptionId.trim()}:${rightOptionId.trim()}`,
    };
  });

  if (correctPairs.length === 0) {
    throw new AssessmentScoringError(
      'Matching scoring requires at least one correct pair.',
    );
  }

  const correctPairOptionIds = correctPairs.flatMap((pair) => [
    pair.leftOptionId,
    pair.rightOptionId,
  ]);

  ensureKnownOptionIds(exercise, correctPairOptionIds, 'Matching scoring');
  ensureNoDuplicates(
    correctPairs.map((pair) => pair.leftOptionId),
    'Matching scoring left options',
  );
  ensureNoDuplicates(
    correctPairs.map((pair) => pair.rightOptionId),
    'Matching scoring right options',
  );

  return correctPairs;
}

export function scoreMultipleChoice(
  exercise: ScorableExercise,
  answer: LearnerAnswerSubmission,
): ExerciseScoreResult {
  ensureAnswerMatchesExercise(exercise, answer);

  if (answer.type !== 'multiple_choice') {
    throw new AssessmentScoringError('Expected a multiple-choice answer.');
  }

  ensureExerciseHasScoring(exercise);

  const selectedOptionIds = normalizeOptionIds(answer.selectedOptionIds);
  const correctOptionIds = normalizeOptionIds(getCorrectOptionIds(exercise));

  if (correctOptionIds.length === 0) {
    throw new AssessmentScoringError(
      'Multiple-choice scoring requires correct option ids.',
    );
  }

  ensureNoDuplicates(selectedOptionIds, 'selectedOptionIds');
  ensureKnownOptionIds(exercise, selectedOptionIds, 'selectedOptionIds');
  ensureKnownOptionIds(exercise, correctOptionIds, 'Multiple-choice scoring');

  const isCorrect = areSetsEqual(selectedOptionIds, correctOptionIds);
  const maxScore = getMaxScore(exercise);

  return createResult(exercise, {
    normalizedAnswer: {
      type: 'multiple_choice',
      exerciseId: answer.exerciseId,
      selectedOptionIds,
    },
    score: isCorrect ? maxScore : 0,
    maxScore,
    correctCount: isCorrect ? 1 : 0,
    totalCount: 1,
    correctOptionIds,
  });
}

export function scoreMatching(
  exercise: ScorableExercise,
  answer: LearnerAnswerSubmission,
): ExerciseScoreResult {
  ensureAnswerMatchesExercise(exercise, answer);

  if (answer.type !== 'matching') {
    throw new AssessmentScoringError('Expected a matching answer.');
  }

  ensureExerciseHasScoring(exercise);

  const correctPairs = parseCorrectPairs(exercise);
  const normalizedPairs = answer.pairs.map((pair) => ({
    leftOptionId: pair.leftOptionId.trim(),
    rightOptionId: pair.rightOptionId.trim(),
  }));
  const submittedOptionIds = normalizedPairs.flatMap((pair) => [
    pair.leftOptionId,
    pair.rightOptionId,
  ]);

  ensureKnownOptionIds(exercise, submittedOptionIds, 'pairs');
  ensureNoDuplicates(
    normalizedPairs.map((pair) => pair.leftOptionId),
    'pairs.leftOptionId',
  );
  ensureNoDuplicates(
    normalizedPairs.map((pair) => pair.rightOptionId),
    'pairs.rightOptionId',
  );

  const correctPairKeys = new Set(correctPairs.map((pair) => pair.key));
  const correctCount = normalizedPairs.filter((pair) =>
    correctPairKeys.has(`${pair.leftOptionId}:${pair.rightOptionId}`),
  ).length;
  const maxScore = correctPairs.length;

  return createResult(exercise, {
    normalizedAnswer: {
      type: 'matching',
      exerciseId: answer.exerciseId,
      pairs: normalizedPairs,
    },
    score: correctCount,
    maxScore,
    correctCount,
    totalCount: correctPairs.length,
    correctOptionIds: correctPairs.map((pair) => pair.key),
  });
}

export function scoreListening(
  exercise: ScorableExercise,
  answer: LearnerAnswerSubmission,
): ExerciseScoreResult {
  ensureAnswerMatchesExercise(exercise, answer);

  if (answer.type !== 'listening') {
    throw new AssessmentScoringError('Expected a listening answer.');
  }

  ensureExerciseHasScoring(exercise);

  const correctOptionIds = normalizeOptionIds(getCorrectOptionIds(exercise));
  const acceptedAnswers = getAcceptedAnswers(exercise).map(normalizeTextAnswer);
  const selectedOptionIds = answer.selectedOptionIds
    ? normalizeOptionIds(answer.selectedOptionIds)
    : undefined;
  const response = answer.response
    ? normalizeTextAnswer(answer.response)
    : undefined;

  if (!selectedOptionIds && !response) {
    throw new AssessmentScoringError(
      'Listening answer requires selectedOptionIds or response.',
    );
  }

  let isCorrect = false;

  if (selectedOptionIds) {
    if (correctOptionIds.length === 0) {
      throw new AssessmentScoringError(
        'Listening selected-option scoring requires correct option ids.',
      );
    }

    ensureNoDuplicates(selectedOptionIds, 'selectedOptionIds');
    ensureKnownOptionIds(exercise, selectedOptionIds, 'selectedOptionIds');
    ensureKnownOptionIds(exercise, correctOptionIds, 'Listening scoring');
    isCorrect = areSetsEqual(selectedOptionIds, correctOptionIds);
  }

  if (response) {
    if (acceptedAnswers.length === 0) {
      throw new AssessmentScoringError(
        'Listening text scoring requires accepted answers.',
      );
    }

    isCorrect = isCorrect || acceptedAnswers.includes(response);
  }

  const maxScore = getMaxScore(exercise);

  return createResult(exercise, {
    normalizedAnswer: {
      type: 'listening',
      exerciseId: answer.exerciseId,
      ...(selectedOptionIds ? { selectedOptionIds } : {}),
      ...(response ? { response } : {}),
    },
    score: isCorrect ? maxScore : 0,
    maxScore,
    correctCount: isCorrect ? 1 : 0,
    totalCount: 1,
    correctOptionIds:
      correctOptionIds.length > 0 ? correctOptionIds : undefined,
    acceptedAnswers: acceptedAnswers.length > 0 ? acceptedAnswers : undefined,
  });
}

export function scoreTextInput(
  exercise: ScorableExercise,
  answer: LearnerAnswerSubmission,
): ExerciseScoreResult {
  ensureAnswerMatchesExercise(exercise, answer);

  if (answer.type !== 'text_input') {
    throw new AssessmentScoringError('Expected a text-input answer.');
  }

  ensureExerciseHasScoring(exercise);

  const acceptedAnswers = getAcceptedAnswers(exercise).map(normalizeTextAnswer);

  if (acceptedAnswers.length === 0) {
    throw new AssessmentScoringError(
      'Text-input scoring requires accepted answers.',
    );
  }

  const response = normalizeTextAnswer(answer.response);
  const isCorrect = acceptedAnswers.includes(response);
  const maxScore = getMaxScore(exercise);

  return createResult(exercise, {
    normalizedAnswer: {
      type: 'text_input',
      exerciseId: answer.exerciseId,
      response,
    },
    score: isCorrect ? maxScore : 0,
    maxScore,
    correctCount: isCorrect ? 1 : 0,
    totalCount: 1,
    acceptedAnswers,
  });
}

export function scoreOrdering(
  exercise: ScorableExercise,
  answer: LearnerAnswerSubmission,
): ExerciseScoreResult {
  ensureAnswerMatchesExercise(exercise, answer);

  if (answer.type !== 'ordering') {
    throw new AssessmentScoringError('Expected an ordering answer.');
  }

  ensureExerciseHasScoring(exercise);

  const orderedOptionIds = normalizeOptionIds(answer.orderedOptionIds);
  const correctOptionIds = normalizeOptionIds(getCorrectOptionIds(exercise));

  if (correctOptionIds.length === 0) {
    throw new AssessmentScoringError(
      'Ordering scoring requires correct option ids.',
    );
  }

  ensureNoDuplicates(orderedOptionIds, 'orderedOptionIds');
  ensureKnownOptionIds(exercise, orderedOptionIds, 'orderedOptionIds');
  ensureKnownOptionIds(exercise, correctOptionIds, 'Ordering scoring');

  const isCorrect =
    orderedOptionIds.length === correctOptionIds.length &&
    orderedOptionIds.every(
      (optionId, index) => optionId === correctOptionIds[index],
    );
  const maxScore = getMaxScore(exercise);

  return createResult(exercise, {
    normalizedAnswer: {
      type: 'ordering',
      exerciseId: answer.exerciseId,
      orderedOptionIds,
    },
    score: isCorrect ? maxScore : 0,
    maxScore,
    correctCount: isCorrect ? 1 : 0,
    totalCount: 1,
    correctOptionIds,
  });
}

export function scoreExercise(
  exercise: ScorableExercise,
  answer: LearnerAnswerSubmission,
): ExerciseScoreResult {
  switch (exercise.type) {
    case 'multiple_choice':
      return scoreMultipleChoice(exercise, answer);
    case 'matching':
      return scoreMatching(exercise, answer);
    case 'listening':
      return scoreListening(exercise, answer);
    case 'text_input':
      return scoreTextInput(exercise, answer);
    case 'ordering':
      return scoreOrdering(exercise, answer);
    default:
      throw new AssessmentScoringError('Unsupported exercise type.');
  }
}
