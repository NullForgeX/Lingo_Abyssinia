import mongoose from 'mongoose';

import { MediaReferenceSchema } from './language.js';

const { Schema, model } = mongoose;

const LessonContentBlockSchema = new Schema(
  {
    type: {
      type: String,
      enum: ['text', 'example', 'media'],
      required: true,
    },
    heading: {
      type: String,
      trim: true,
      maxlength: 160,
      default: null,
    },
    body: {
      type: String,
      trim: true,
      maxlength: 5000,
      default: null,
    },
    media: {
      type: MediaReferenceSchema,
      default: null,
    },
  },
  { _id: false },
);

const LessonSchema = new Schema(
  {
    languageId: {
      type: Schema.Types.ObjectId,
      ref: 'Language',
      required: true,
      index: true,
    },
    unitId: {
      type: Schema.Types.ObjectId,
      ref: 'Unit',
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
    contentBlocks: {
      type: [LessonContentBlockSchema],
      default: [],
      validate: {
        validator(blocks: unknown[]) {
          return blocks.length <= 100;
        },
        message: 'Lesson cannot contain more than 100 content blocks.',
      },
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
    estimatedDurationMinutes: {
      type: Number,
      min: 1,
      max: 600,
      default: null,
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

LessonSchema.index({ unitId: 1, slug: 1 }, { unique: true });
LessonSchema.index({ unitId: 1, order: 1 });
LessonSchema.index({ languageId: 1, publishState: 1, order: 1 });
LessonSchema.index({ unitId: 1, publishState: 1, order: 1 });

export const LessonModel = mongoose.models.Lesson ?? model('Lesson', LessonSchema);
