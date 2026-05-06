import { describe, expect, it } from 'vitest';

import {
  CurriculumListQuerySchema,
  ExerciseCreateRequestSchema,
  LanguageCreateRequestSchema,
  LessonCreateRequestSchema,
  UnitCreateRequestSchema,
} from './curriculum.js';

describe('curriculum contracts', () => {
  it('validates language create payloads', () => {
    const language = LanguageCreateRequestSchema.parse({
      name: 'Amharic',
      slug: 'amharic',
      nativeName: 'Amarigna',
      script: 'Ethiopic',
      proficiencyLevels: [{ code: 'beginner', label: 'Beginner', order: 0 }],
      status: 'active',
    });

    expect(language.slug).toBe('amharic');
    expect(() =>
      LanguageCreateRequestSchema.parse({
        name: 'Amharic',
        slug: 'Amharic',
        script: 'Ethiopic',
        proficiencyLevels: [],
        status: 'active',
      }),
    ).toThrow();
  });

  it('validates hierarchy resource payloads', () => {
    const languageId = '6804d0f4f89d4b82ce0f8b01';
    const unitId = '6804d0f4f89d4b82ce0f8b02';

    expect(
      UnitCreateRequestSchema.parse({
        languageId,
        title: 'Greetings',
        slug: 'greetings',
        order: 0,
        publishState: 'draft',
      }).languageId,
    ).toBe(languageId);

    expect(
      LessonCreateRequestSchema.parse({
        languageId,
        unitId,
        title: 'Morning Greetings',
        slug: 'morning-greetings',
        order: 0,
        publishState: 'published',
        contentBlocks: [{ type: 'text', body: 'Selam.' }],
      }).contentBlocks,
    ).toHaveLength(1);
  });

  it('bounds exercise prompt, options, and scoring payloads', () => {
    const lessonId = '6804d0f4f89d4b82ce0f8b03';
    const exercise = ExerciseCreateRequestSchema.parse({
      lessonId,
      type: 'multiple_choice',
      order: 0,
      publishState: 'draft',
      prompt: { text: 'Choose the greeting.' },
      options: [{ id: 'a', label: 'Selam' }],
      scoring: { maxScore: 1, correctOptionIds: ['a'] },
    });

    expect(exercise.type).toBe('multiple_choice');

    expect(() =>
      ExerciseCreateRequestSchema.parse({
        lessonId,
        type: 'essay',
        order: 0,
        publishState: 'draft',
        prompt: { text: 'Write a paragraph.' },
      }),
    ).toThrow();

    expect(() =>
      ExerciseCreateRequestSchema.parse({
        lessonId,
        type: 'multiple_choice',
        order: 0,
        publishState: 'draft',
        prompt: { text: 'Choose.' },
        options: Array.from({ length: 101 }, (_, index) => ({
          id: `option-${index}`,
          label: `Option ${index}`,
        })),
      }),
    ).toThrow();
  });

  it('supports shared curriculum list query filters', () => {
    expect(
      CurriculumListQuerySchema.parse({
        languageId: '6804d0f4f89d4b82ce0f8b01',
        publishState: 'published',
        pageSize: '50',
      }),
    ).toEqual({
      languageId: '6804d0f4f89d4b82ce0f8b01',
      publishState: 'published',
      page: 1,
      pageSize: 50,
      order: 'desc',
    });
  });
});
