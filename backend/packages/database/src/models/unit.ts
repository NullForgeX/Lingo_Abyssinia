import mongoose from 'mongoose';

import { MediaReferenceSchema } from './language.js';

const { Schema, model } = mongoose;

const UnitSchema = new Schema(
  {
    languageId: {
      type: Schema.Types.ObjectId,
      ref: 'Language',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 120,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    summary: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: null,
    },
    order: {
      type: Number,
      required: true,
      min: 0,
    },
    publishState: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'draft',
      index: true,
    },
    primaryMedia: {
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

UnitSchema.index({ languageId: 1, slug: 1 }, { unique: true });
UnitSchema.index({ languageId: 1, order: 1 });
UnitSchema.index({ languageId: 1, publishState: 1, order: 1 });

export const UnitModel = mongoose.models.Unit ?? model('Unit', UnitSchema);
