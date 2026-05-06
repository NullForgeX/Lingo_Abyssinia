import { describe, expect, it } from 'vitest';

import {
  CertificateCreateRequestSchema,
  CertificateListQuerySchema,
} from './certificate.js';

describe('certificate contracts', () => {
  const learnerId = '6804d0f4f89d4b82ce0f8b01';
  const languageId = '6804d0f4f89d4b82ce0f8b02';
  const unitId = '6804d0f4f89d4b82ce0f8b03';
  const progressId = '6804d0f4f89d4b82ce0f8b04';

  it('validates certificate create payloads with defaults', () => {
    const certificate = CertificateCreateRequestSchema.parse({
      learnerId,
      languageId,
      unitId,
      qualificationBasis: {
        languageId,
        unitId,
        progressId,
        completedLessonCount: 10,
        totalLessonCount: 10,
        completionPercentage: 100,
      },
      verification: {
        code: 'LINGO-AMH-2026-0001',
      },
    });

    expect(certificate.status).toBe('pending');
    expect(certificate.issuedAt).toBeNull();
    expect(certificate.revokedAt).toBeNull();
  });

  it('bounds qualification and revocation fields', () => {
    expect(() =>
      CertificateCreateRequestSchema.parse({
        learnerId,
        languageId,
        qualificationBasis: {
          languageId,
          completionPercentage: 101,
        },
        verification: {
          code: 'LINGO-AMH-2026-0001',
        },
      }),
    ).toThrow();

    expect(() =>
      CertificateCreateRequestSchema.parse({
        learnerId,
        languageId,
        qualificationBasis: {
          languageId,
          completionPercentage: 100,
          summary: 'x'.repeat(1_001),
        },
        verification: {
          code: 'LINGO-AMH-2026-0001',
        },
      }),
    ).toThrow();
  });

  it('validates verification metadata', () => {
    expect(() =>
      CertificateCreateRequestSchema.parse({
        learnerId,
        languageId,
        qualificationBasis: {
          languageId,
          completionPercentage: 100,
        },
        verification: {
          code: 'short',
        },
      }),
    ).toThrow();

    expect(() =>
      CertificateCreateRequestSchema.parse({
        learnerId,
        languageId,
        qualificationBasis: {
          languageId,
          completionPercentage: 100,
        },
        verification: {
          code: 'LINGO-AMH-2026-0001',
          url: 'not-a-url',
        },
      }),
    ).toThrow();
  });

  it('supports certificate list query filters', () => {
    expect(
      CertificateListQuerySchema.parse({
        learnerId,
        languageId,
        status: 'issued',
        verificationCode: 'LINGO-AMH-2026-0001',
        pageSize: '10',
      }),
    ).toEqual({
      learnerId,
      languageId,
      status: 'issued',
      verificationCode: 'LINGO-AMH-2026-0001',
      page: 1,
      pageSize: 10,
      order: 'desc',
    });
  });
});
