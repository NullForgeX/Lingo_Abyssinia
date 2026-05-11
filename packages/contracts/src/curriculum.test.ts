import { describe, expect, it } from 'vitest';

import {
  CurriculumListQuerySchema,
  CurriculumReorderRequestSchema,
  ExerciseCreateRequestSchema,
  LearnerCurriculumListQuerySchema,
  LearnerExerciseDtoSchema,
  LearnerLanguageListQuerySchema,
  LearnerLanguageSummaryDtoSchema,
  LearnerLessonDetailDtoSchema,
  LearnerLessonSummaryDtoSchema,
  LanguageCreateRequestSchema,
  LessonCreateRequestSchema,
  PublishStateTransitionRequestSchema,
  StaffCurriculumListQuerySchema,
  StaffLessonDtoSchema,
  StaffLessonSummaryDtoSchema,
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

  it('validates bounded lesson text, examples, and media references', () => {
    const languageId = '6804d0f4f89d4b82ce0f8b01';
    const unitId = '6804d0f4f89d4b82ce0f8b02';

    const lesson = LessonCreateRequestSchema.parse({
      languageId,
      unitId,
      title: 'Morning Greetings',
      slug: 'morning-greetings',
      order: 0,
      contentBlocks: [
        { type: 'text', heading: 'Pattern', body: 'Use Selam as a greeting.' },
        { type: 'example', heading: 'Script', body: 'Selam - greeting' },
        {
          type: 'media',
          heading: 'Pronunciation',
          media: {
            type: 'audio',
            url: 'https://cdn.example.com/audio/selam.mp3',
            mimeType: 'audio/mpeg',
            durationSeconds: 3,
          },
        },
        {
          type: 'media',
          heading: 'Visual aid',
          media: {
            type: 'image',
            url: 'https://cdn.example.com/images/selam.png',
            mimeType: 'image/png',
            width: 800,
            height: 600,
            altText: 'Greeting card.',
          },
        },
      ],
    });

    expect(lesson.contentBlocks).toHaveLength(4);
    expect(() =>
      LessonCreateRequestSchema.parse({
        languageId,
        unitId,
        title: 'Invalid Media',
        slug: 'invalid-media',
        order: 1,
        contentBlocks: [
          {
            type: 'media',
            media: {
              type: 'audio',
              url: 'not-a-url',
              mimeType: 'audio/mpeg',
            },
          },
        ],
      }),
    ).toThrow();
    expect(() =>
      LessonCreateRequestSchema.parse({
        languageId,
        unitId,
        title: 'Long Body',
        slug: 'long-body',
        order: 2,
        contentBlocks: [{ type: 'text', body: 'a'.repeat(5001) }],
      }),
    ).toThrow();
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

  it('validates staff and learner curriculum list query allowlists', () => {
    expect(
      StaffCurriculumListQuerySchema.parse({
        publishState: 'draft',
        status: 'inactive',
        sort: 'updatedAt',
        search: 'greetings',
        includeArchived: 'true',
      }),
    ).toMatchObject({
      publishState: 'draft',
      status: 'inactive',
      sort: 'updatedAt',
      search: 'greetings',
      includeArchived: true,
    });

    expect(
      LearnerCurriculumListQuerySchema.parse({
        languageId: '6804d0f4f89d4b82ce0f8b01',
      }),
    ).toMatchObject({
      languageId: '6804d0f4f89d4b82ce0f8b01',
      sort: 'order',
      page: 1,
      pageSize: 20,
    });

    expect(LearnerLanguageListQuerySchema.parse({})).toMatchObject({
      sort: 'name',
      order: 'asc',
      page: 1,
      pageSize: 20,
    });

    expect(() =>
      StaffCurriculumListQuerySchema.parse({ sort: 'passwordHash' }),
    ).toThrow();
    expect(() =>
      LearnerCurriculumListQuerySchema.parse({ publishState: 'draft' }),
    ).toThrow();
    expect(() =>
      LearnerLanguageListQuerySchema.parse({ sort: 'order' }),
    ).toThrow();
  });

  it('validates publish transitions and duplicate-free reorder payloads', () => {
    expect(
      PublishStateTransitionRequestSchema.parse({
        targetState: 'published',
        reason: 'Ready for review.',
      }),
    ).toEqual({
      targetState: 'published',
      reason: 'Ready for review.',
    });

    expect(
      CurriculumReorderRequestSchema.parse({
        items: [
          { id: '6804d0f4f89d4b82ce0f8b01', order: 0 },
          { id: '6804d0f4f89d4b82ce0f8b02', order: 1 },
        ],
      }).items,
    ).toHaveLength(2);

    expect(() =>
      CurriculumReorderRequestSchema.parse({
        items: [
          { id: '6804d0f4f89d4b82ce0f8b01', order: 0 },
          { id: '6804d0f4f89d4b82ce0f8b01', order: 1 },
        ],
      }),
    ).toThrow();
    expect(() =>
      CurriculumReorderRequestSchema.parse({
        items: [
          { id: '6804d0f4f89d4b82ce0f8b01', order: 0 },
          { id: '6804d0f4f89d4b82ce0f8b02', order: 0 },
        ],
      }),
    ).toThrow();
  });

  it('separates staff and learner lesson DTO visibility', () => {
    const baseLesson = {
      id: '6804d0f4f89d4b82ce0f8b01',
      languageId: '6804d0f4f89d4b82ce0f8b02',
      unitId: '6804d0f4f89d4b82ce0f8b03',
      title: 'Morning Greetings',
      slug: 'morning-greetings',
      summary: 'Practice greetings.',
      contentBlocks: [{ type: 'text', body: 'Selam.' }],
      order: 0,
      publishState: 'draft',
      estimatedDurationMinutes: 8,
      createdAt: '2026-05-07T10:00:00.000Z',
      updatedAt: '2026-05-07T10:00:00.000Z',
      deletedAt: null,
    };

    expect(StaffLessonDtoSchema.parse(baseLesson).publishState).toBe('draft');
    expect(StaffLessonSummaryDtoSchema.parse(baseLesson)).not.toHaveProperty(
      'contentBlocks',
    );

    const learnerSummary = LearnerLessonSummaryDtoSchema.parse(baseLesson);
    expect(learnerSummary).not.toHaveProperty('publishState');
    expect(learnerSummary).not.toHaveProperty('deletedAt');
    expect(learnerSummary).not.toHaveProperty('contentBlocks');

    const learnerDetail = LearnerLessonDetailDtoSchema.parse(baseLesson);
    expect(learnerDetail.contentBlocks).toHaveLength(1);
    expect(learnerDetail).not.toHaveProperty('publishState');
  });

  it('keeps learner language and exercise DTOs free from editorial fields and answer keys', () => {
    const language = LearnerLanguageSummaryDtoSchema.parse({
      id: '6804d0f4f89d4b82ce0f8b01',
      name: 'Amharic',
      slug: 'amharic',
      nativeName: 'Amarigna',
      script: 'Ethiopic',
      proficiencyLevels: [{ code: 'beginner', label: 'Beginner', order: 0 }],
      status: 'active',
      createdAt: '2026-05-07T10:00:00.000Z',
      updatedAt: '2026-05-07T10:00:00.000Z',
      deletedAt: null,
    });
    const exercise = LearnerExerciseDtoSchema.parse({
      id: '6804d0f4f89d4b82ce0f8b02',
      lessonId: '6804d0f4f89d4b82ce0f8b03',
      type: 'multiple_choice',
      order: 0,
      publishState: 'published',
      prompt: { text: 'Choose the greeting.' },
      options: [{ id: 'a', label: 'Selam' }],
      scoring: { maxScore: 1, correctOptionIds: ['a'] },
      explanation: 'Selam is a greeting.',
      createdAt: '2026-05-07T10:00:00.000Z',
      updatedAt: '2026-05-07T10:00:00.000Z',
      deletedAt: null,
    });

    expect(language).not.toHaveProperty('status');
    expect(language).not.toHaveProperty('deletedAt');
    expect(exercise).not.toHaveProperty('publishState');
    expect(exercise).not.toHaveProperty('scoring');
    expect(exercise.explanation).toBe('Selam is a greeting.');
  });
});
