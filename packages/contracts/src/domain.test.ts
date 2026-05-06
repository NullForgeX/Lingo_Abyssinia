import { describe, expect, it } from 'vitest';

import {
  ActivationStateSchema,
  AttemptStatusSchema,
  CertificateStatusSchema,
  ExerciseTypeSchema,
  ImageMediaReferenceSchema,
  MediaReferenceSchema,
  ModerationStateSchema,
  NotificationTypeSchema,
  ObjectIdStringSchema,
  PublishStateSchema,
  ResourceMetadataSchema,
  TypedMediaReferenceSchema,
} from './domain.js';
import { PaginationQuerySchema, createPaginatedListSchema } from './http.js';

describe('domain contracts', () => {
  it('validates Mongo ObjectId strings', () => {
    expect(ObjectIdStringSchema.parse('6804d0f4f89d4b82ce0f8b01')).toBe(
      '6804d0f4f89d4b82ce0f8b01',
    );

    expect(() => ObjectIdStringSchema.parse('not-an-object-id')).toThrow();
    expect(() => ObjectIdStringSchema.parse('6804d0f4f89d4b82ce0f8b0')).toThrow();
  });

  it('keeps shared enums constrained to approved values', () => {
    expect(PublishStateSchema.parse('published')).toBe('published');
    expect(ActivationStateSchema.parse('active')).toBe('active');
    expect(ModerationStateSchema.parse('flagged')).toBe('flagged');
    expect(ExerciseTypeSchema.parse('multiple_choice')).toBe('multiple_choice');
    expect(AttemptStatusSchema.parse('scored')).toBe('scored');
    expect(NotificationTypeSchema.parse('badge_awarded')).toBe('badge_awarded');
    expect(CertificateStatusSchema.parse('issued')).toBe('issued');

    expect(() => PublishStateSchema.parse('live')).toThrow();
    expect(() => ActivationStateSchema.parse('enabled')).toThrow();
    expect(() => ModerationStateSchema.parse('approved')).toThrow();
    expect(() => ExerciseTypeSchema.parse('essay')).toThrow();
    expect(() => AttemptStatusSchema.parse('complete')).toThrow();
    expect(() => NotificationTypeSchema.parse('email')).toThrow();
    expect(() => CertificateStatusSchema.parse('expired')).toThrow();
  });

  it('validates bounded media references', () => {
    const media = MediaReferenceSchema.parse({
      type: 'audio',
      url: 'https://cdn.example.com/media/greeting.mp3',
      mimeType: 'audio/mpeg',
      sizeBytes: 128000,
      durationSeconds: 8,
      caption: 'Greeting audio.',
    });

    expect(media.type).toBe('audio');

    expect(() =>
      MediaReferenceSchema.parse({
        type: 'image',
        url: 'not-a-url',
        mimeType: 'image/png',
      }),
    ).toThrow();

    expect(() =>
      MediaReferenceSchema.parse({
        type: 'file',
        url: 'https://cdn.example.com/huge.bin',
        mimeType: 'application/octet-stream',
        sizeBytes: 100_000_001,
      }),
    ).toThrow();
  });

  it('applies type-specific media requirements', () => {
    expect(
      ImageMediaReferenceSchema.parse({
        type: 'image',
        url: 'https://cdn.example.com/chart.png',
        mimeType: 'image/png',
        altText: 'A Fidel chart.',
      }).altText,
    ).toBe('A Fidel chart.');

    expect(() =>
      TypedMediaReferenceSchema.parse({
        type: 'image',
        url: 'https://cdn.example.com/chart.png',
        mimeType: 'image/png',
      }),
    ).toThrow();

    expect(() =>
      TypedMediaReferenceSchema.parse({
        type: 'audio',
        url: 'https://cdn.example.com/audio.mp3',
        mimeType: 'audio/mpeg',
      }),
    ).toThrow();
  });

  it('validates resource metadata serialization shape', () => {
    const metadata = ResourceMetadataSchema.parse({
      id: '6804d0f4f89d4b82ce0f8b01',
      createdAt: '2026-04-20T12:34:56.000Z',
      updatedAt: '2026-04-21T12:34:56.000Z',
      deletedAt: null,
    });

    expect(metadata.deletedAt).toBeNull();
    expect(() =>
      ResourceMetadataSchema.parse({
        id: '6804d0f4f89d4b82ce0f8b01',
        createdAt: new Date(),
        updatedAt: '2026-04-21T12:34:56.000Z',
      }),
    ).toThrow();
  });

  it('supports shared pagination defaults and list shapes', () => {
    expect(PaginationQuerySchema.parse({})).toEqual({
      page: 1,
      pageSize: 20,
      order: 'desc',
    });

    const listSchema = createPaginatedListSchema(ResourceMetadataSchema);
    const list = listSchema.parse({
      items: [],
      pagination: {
        page: 1,
        pageSize: 20,
        totalItems: 0,
        totalPages: 0,
      },
    });

    expect(list.items).toHaveLength(0);
  });
});
