import mongoose from 'mongoose';

import { MediaReferenceSchema } from './language.js';

const { Schema, model } = mongoose;

const QualificationBasisSchema = new Schema(
  {
    languageId: {
      type: Schema.Types.ObjectId,
      ref: 'Language',
      required: true,
    },
    unitId: {
      type: Schema.Types.ObjectId,
      ref: 'Unit',
      default: null,
    },
    progressId: {
      type: Schema.Types.ObjectId,
      ref: 'Progress',
      default: null,
    },
    completedLessonCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    totalLessonCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    completionPercentage: {
      type: Number,
      min: 0,
      max: 100,
      required: true,
    },
    summary: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },
  },
  { _id: false },
);

const CertificateVerificationSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 120,
    },
    url: {
      type: String,
      trim: true,
      maxlength: 2048,
      default: null,
    },
  },
  { _id: false },
);

const CertificateSchema = new Schema(
  {
    learnerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    languageId: {
      type: Schema.Types.ObjectId,
      ref: 'Language',
      required: true,
      index: true,
    },
    unitId: {
      type: Schema.Types.ObjectId,
      ref: 'Unit',
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'issued', 'revoked'],
      default: 'pending',
      index: true,
    },
    qualificationBasis: {
      type: QualificationBasisSchema,
      required: true,
    },
    issuedAt: {
      type: Date,
      default: null,
      index: true,
    },
    issuedByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revokedByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    revokeReason: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },
    verification: {
      type: CertificateVerificationSchema,
      required: true,
    },
    artifactMedia: {
      type: MediaReferenceSchema,
      default: null,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

CertificateSchema.index({ 'verification.code': 1 }, { unique: true });
CertificateSchema.index({ learnerId: 1, languageId: 1, status: 1, issuedAt: -1 });
CertificateSchema.index({ learnerId: 1, issuedAt: -1 });
CertificateSchema.index({ languageId: 1, status: 1, issuedAt: -1 });
CertificateSchema.index({ status: 1, createdAt: -1 });

export const CertificateModel =
  mongoose.models.Certificate ?? model('Certificate', CertificateSchema);
