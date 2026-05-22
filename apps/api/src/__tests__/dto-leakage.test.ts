import { describe, expect, it } from 'vitest';

import {
  toLearnerExerciseDto,
  toLearnerLanguageDetailDto,
  toLearnerLessonDetailDto,
  toLearnerUnitDetailDto,
  toStaffExerciseDto,
} from '../modules/curriculum/services/curriculum.dto.js';

const baseTimestamps = {
  createdAt: '2026-04-20T12:34:56.000Z',
  updatedAt: '2026-04-21T12:34:56.000Z',
};

describe('learner-facing DTOs hide privileged staff content', () => {
  it('hides scoring metadata (correctOptionIds, acceptedAnswers) from learner exercises', () => {
    const exerciseSource = {
      _id: '6804d0f4f89d4b82ce0f8b01',
      lessonId: '6804d0f4f89d4b82ce0f8b02',
      type: 'multiple_choice' as const,
      order: 0,
      publishState: 'published' as const,
      prompt: { text: 'Pick the greeting.' },
      options: [
        { id: 'a', label: 'Selam' },
        { id: 'b', label: 'Wow' },
      ],
      scoring: {
        maxScore: 1,
        correctOptionIds: ['a'],
        acceptedAnswers: ['selam', 'hi'],
      },
      explanation: 'Selam is the Amharic greeting.',
      ...baseTimestamps,
    };

    const staffDto = toStaffExerciseDto(exerciseSource);
    const learnerDto = toLearnerExerciseDto(exerciseSource);

    // Staff sees scoring.
    expect(staffDto.scoring?.correctOptionIds).toEqual(['a']);
    expect(staffDto.scoring?.acceptedAnswers).toEqual(['selam', 'hi']);

    // Learner does not.
    expect((learnerDto as unknown as Record<string, unknown>).scoring).toBeUndefined();
    expect(JSON.stringify(learnerDto)).not.toContain('correctOptionIds');
    expect(JSON.stringify(learnerDto)).not.toContain('acceptedAnswers');
  });

  it('hides publishState from learner-facing unit and lesson detail DTOs', () => {
    const unitSource = {
      _id: '6804d0f4f89d4b82ce0f8b03',
      languageId: '6804d0f4f89d4b82ce0f8b04',
      title: 'Greetings',
      slug: 'greetings',
      summary: 'Greeting basics.',
      description: 'Detailed description here.',
      order: 0,
      publishState: 'published' as const,
      ...baseTimestamps,
    };
    const lessonSource = {
      _id: '6804d0f4f89d4b82ce0f8b05',
      languageId: '6804d0f4f89d4b82ce0f8b04',
      unitId: '6804d0f4f89d4b82ce0f8b03',
      title: 'Morning Greetings',
      slug: 'morning-greetings',
      summary: 'Practice morning greetings.',
      contentBlocks: [
        { type: 'text' as const, heading: 'Pattern', body: 'Use Selam.' },
      ],
      order: 0,
      publishState: 'published' as const,
      estimatedDurationMinutes: 5,
      ...baseTimestamps,
    };

    const learnerUnit = toLearnerUnitDetailDto(unitSource);
    const learnerLesson = toLearnerLessonDetailDto(lessonSource);

    expect((learnerUnit as unknown as Record<string, unknown>).publishState).toBeUndefined();
    expect((learnerLesson as unknown as Record<string, unknown>).publishState).toBeUndefined();
    expect(JSON.stringify(learnerUnit)).not.toContain('publishState');
    expect(JSON.stringify(learnerLesson)).not.toContain('publishState');
  });

  it('does not leak inactive/deleted bookkeeping on learner language DTO', () => {
    const languageSource = {
      _id: '6804d0f4f89d4b82ce0f8b04',
      name: 'Amharic',
      slug: 'amharic',
      script: 'Ethiopic',
      proficiencyLevels: [{ code: 'beginner', label: 'Beginner', order: 0 }],
      status: 'active' as const,
      deletedAt: null,
      ...baseTimestamps,
    };

    const learnerLanguage = toLearnerLanguageDetailDto(languageSource);
    const serialized = JSON.stringify(learnerLanguage);

    expect((learnerLanguage as unknown as Record<string, unknown>).status).toBeUndefined();
    expect(serialized).not.toContain('deletedAt');
    expect(serialized).not.toContain('"status"');
  });
});
