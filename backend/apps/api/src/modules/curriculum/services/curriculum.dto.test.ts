import { describe, expect, it } from 'vitest';

import {
  buildLearnerCurriculumSort,
  buildStaffCurriculumSort,
  getLearnerLanguageVisibilityFilter,
  getLearnerPublishableVisibilityFilter,
  toLearnerExerciseDto,
  toLearnerLanguageDetailDto,
  toLearnerLessonDetailDto,
  toLearnerLessonSummaryDto,
  toStaffExerciseDto,
  toStaffLanguageDto,
  toStaffLessonDto,
} from './curriculum.dto.js';

const now = new Date('2026-05-07T10:00:00.000Z');

describe('curriculum DTO helpers', () => {
  it('maps staff and learner language DTOs with separate visibility fields', () => {
    const language = {
      _id: '6804d0f4f89d4b82ce0f8b01',
      name: 'Amharic',
      slug: 'amharic',
      nativeName: 'Amarigna',
      summary: 'Learn Amharic.',
      description: 'Structured beginner Amharic curriculum.',
      script: 'Ethiopic',
      proficiencyLevels: [{ code: 'beginner', label: 'Beginner', order: 0 }],
      status: 'active' as const,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    expect(toStaffLanguageDto(language)).toMatchObject({
      id: '6804d0f4f89d4b82ce0f8b01',
      status: 'active',
      deletedAt: undefined,
    });
    expect(toLearnerLanguageDetailDto(language)).toEqual({
      id: '6804d0f4f89d4b82ce0f8b01',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      name: 'Amharic',
      slug: 'amharic',
      nativeName: 'Amarigna',
      summary: 'Learn Amharic.',
      description: 'Structured beginner Amharic curriculum.',
      script: 'Ethiopic',
      proficiencyLevels: [{ code: 'beginner', label: 'Beginner', order: 0 }],
      primaryMedia: undefined,
    });
  });

  it('maps learner lesson summaries without lesson bodies and details with content blocks', () => {
    const lesson = {
      _id: '6804d0f4f89d4b82ce0f8b02',
      languageId: '6804d0f4f89d4b82ce0f8b01',
      unitId: '6804d0f4f89d4b82ce0f8b03',
      title: 'Morning Greetings',
      slug: 'morning-greetings',
      summary: 'Practice morning greetings.',
      contentBlocks: [
        { type: 'text' as const, heading: 'Greeting', body: 'Selam.' },
      ],
      order: 0,
      publishState: 'draft' as const,
      estimatedDurationMinutes: 8,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    expect(toStaffLessonDto(lesson)).toMatchObject({
      publishState: 'draft',
      contentBlocks: [{ type: 'text', heading: 'Greeting', body: 'Selam.' }],
    });
    expect(toLearnerLessonSummaryDto(lesson)).not.toHaveProperty('contentBlocks');
    expect(toLearnerLessonSummaryDto(lesson)).not.toHaveProperty('publishState');
    expect(toLearnerLessonDetailDto(lesson).contentBlocks).toHaveLength(1);
  });

  it('keeps scoring answer keys out of learner exercise DTOs', () => {
    const exercise = {
      _id: '6804d0f4f89d4b82ce0f8b04',
      lessonId: '6804d0f4f89d4b82ce0f8b02',
      type: 'multiple_choice' as const,
      order: 0,
      publishState: 'published' as const,
      prompt: { text: 'Choose the greeting.' },
      options: [{ id: 'a', label: 'Selam' }],
      scoring: { maxScore: 1, correctOptionIds: ['a'] },
      explanation: 'Selam is a greeting.',
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    expect(toStaffExerciseDto(exercise).scoring).toEqual({
      maxScore: 1,
      correctOptionIds: ['a'],
      acceptedAnswers: undefined,
    });
    expect(toLearnerExerciseDto(exercise)).not.toHaveProperty('scoring');
    expect(toLearnerExerciseDto(exercise)).not.toHaveProperty('publishState');
  });

  it('builds learner visibility filters and stable sort specs', () => {
    expect(getLearnerLanguageVisibilityFilter()).toEqual({
      status: 'active',
      deletedAt: null,
    });
    expect(getLearnerPublishableVisibilityFilter()).toEqual({
      publishState: 'published',
      deletedAt: null,
    });
    expect(buildStaffCurriculumSort({ sort: 'updatedAt', order: 'desc' })).toEqual({
      updatedAt: -1,
      _id: -1,
    });
    expect(buildLearnerCurriculumSort({ sort: 'order', order: 'asc' })).toEqual({
      order: 1,
      _id: 1,
    });
  });
});
