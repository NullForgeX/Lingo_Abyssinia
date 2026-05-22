import type { CatalogExercise } from '../data/course-catalog.js';

type ExerciseInsert = {
  type: 'multiple_choice' | 'text_input' | 'listening' | 'matching' | 'ordering';
  order: number;
  publishState: 'published';
  prompt: { text: string };
  options: Array<{ id: string; label: string }>;
  scoring: {
    maxScore: number;
    correctOptionIds?: string[];
    acceptedAnswers?: string[];
  };
  explanation: string | null;
};

function buildMultipleChoice(exercise: CatalogExercise, order: number): ExerciseInsert {
  const options = (exercise.options ?? []).map((label, index) => ({
    id: String.fromCharCode(97 + index),
    label,
  }));
  const correctOptionIds = options
    .filter((option) => option.label === exercise.correctAnswer)
    .map((option) => option.id);

  return {
    type: 'multiple_choice',
    order,
    publishState: 'published',
    prompt: { text: exercise.question },
    options,
    scoring: {
      maxScore: 1,
      correctOptionIds: correctOptionIds.length > 0 ? correctOptionIds : [options[0]?.id ?? 'a'],
    },
    explanation: null,
  };
}

export function mapCatalogExercise(exercise: CatalogExercise, order: number): ExerciseInsert {
  if (exercise.type === 'translation') {
    return {
      type: 'text_input',
      order,
      publishState: 'published',
      prompt: { text: exercise.question },
      options: [],
      scoring: {
        maxScore: 1,
        acceptedAnswers: [exercise.correctAnswer],
      },
      explanation: null,
    };
  }

  if (exercise.type === 'audio') {
    const promptText = exercise.audioText
      ? `${exercise.question} Phrase: "${exercise.audioText}".`
      : exercise.question;

    return buildMultipleChoice(
      {
        ...exercise,
        type: 'multiple-choice',
        question: promptText,
      },
      order,
    );
  }

  return buildMultipleChoice(exercise, order);
}
