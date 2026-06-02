import { z } from 'zod';

import './openapi.js';

import {
  CertificateStatusSchema,
  MediaReferenceSchema,
  ObjectIdStringSchema,
  ResourceMetadataSchema,
  createBoundedTextSchema,
} from './domain.js';
import {
  PaginationQuerySchema,
  createPaginatedSuccessEnvelopeSchema,
  createSuccessEnvelopeSchema,
} from './http.js';

const QualificationBasisSchema = z.object({
  languageId: ObjectIdStringSchema,
  unitId: ObjectIdStringSchema.optional(),
  progressId: ObjectIdStringSchema.optional(),
  completedLessonCount: z.number().int().nonnegative().default(0),
  totalLessonCount: z.number().int().nonnegative().default(0),
  completionPercentage: z.number().min(0).max(100),
  summary: createBoundedTextSchema({
    max: 1_000,
    description: 'Human-readable qualification basis summary.',
    example: 'Completed the beginner Amharic learning path.',
  }).optional(),
}).openapi('CertificateQualificationBasis', {
  description: 'Snapshot of the completion basis used for a certificate record.',
});

const CertificateVerificationSchema = z.object({
  code: z.string().trim().min(8).max(120).openapi({
    description: 'Public or internal verification code for the certificate.',
    example: 'LINGO-AMH-2026-0001',
  }),
  url: z.string().trim().url().max(2_048).optional().openapi({
    description: 'Optional verification URL if public verification is enabled later.',
    example: 'https://verify.example.com/certificates/LINGO-AMH-2026-0001',
  }),
}).openapi('CertificateVerification', {
  description: 'Certificate verification metadata.',
});

export const CertificateSchema = ResourceMetadataSchema.extend({
  learnerId: ObjectIdStringSchema,
  languageId: ObjectIdStringSchema,
  unitId: ObjectIdStringSchema.optional(),
  status: CertificateStatusSchema,
  qualificationBasis: QualificationBasisSchema,
  issuedAt: z.string().datetime().nullable().default(null),
  issuedByUserId: ObjectIdStringSchema.optional(),
  revokedAt: z.string().datetime().nullable().default(null),
  revokedByUserId: ObjectIdStringSchema.optional(),
  revokeReason: createBoundedTextSchema({
    max: 1_000,
    description: 'Internal reason recorded when a certificate is revoked.',
    example: 'Issued in error after content migration.',
  }).optional(),
  verification: CertificateVerificationSchema,
  artifactMedia: MediaReferenceSchema.optional(),
}).openapi('Certificate', {
  description: 'Certificate foundation record for later issuance and retrieval workflows.',
});

export const CertificateCreateRequestSchema = CertificateSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
}).extend({
  status: CertificateStatusSchema.default('pending'),
  issuedAt: z.string().datetime().nullable().default(null),
  revokedAt: z.string().datetime().nullable().default(null),
}).openapi('CertificateCreateRequest');
export const CertificateUpdateRequestSchema = CertificateCreateRequestSchema.partial().openapi(
  'CertificateUpdateRequest',
);

export const CertificateListQuerySchema = PaginationQuerySchema.extend({
  learnerId: ObjectIdStringSchema.optional(),
  languageId: ObjectIdStringSchema.optional(),
  unitId: ObjectIdStringSchema.optional(),
  status: CertificateStatusSchema.optional(),
  verificationCode: z.string().trim().min(1).max(120).optional(),
}).openapi('CertificateListQuery', {
  description: 'Shared query shape for later certificate list and lookup endpoints.',
});

export const CertificateEnvelopeSchema = createSuccessEnvelopeSchema(CertificateSchema).openapi(
  'CertificateEnvelope',
);
export const CertificateListEnvelopeSchema = createPaginatedSuccessEnvelopeSchema(
  CertificateSchema,
).openapi('CertificateListEnvelope');

export type CertificateQualificationBasis = z.infer<typeof QualificationBasisSchema>;
export type CertificateVerification = z.infer<typeof CertificateVerificationSchema>;
export type Certificate = z.infer<typeof CertificateSchema>;
export type CertificateListQuery = z.infer<typeof CertificateListQuerySchema>;
