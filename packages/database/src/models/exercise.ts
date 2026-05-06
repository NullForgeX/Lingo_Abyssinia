import mongoose from 'mongoose';

import { MediaReferenceSchema } from './language.js';

const { Schema, model } = mongoose;

const ExercisePromptSchema = new Schema(
  {
    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    media: {
      type: MediaReferenceSchema,
      default: null,
    },
  },
  { _id: false },
);

const ExerciseOptionSchema = new Schema(
  {
    id: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    media: {
      type: MediaReferenceSchema,
      default: null,
    },
  },
  { _id: false },
);

const ExerciseScoringSchema = new Schema(
  {
    maxScore: {
      type: Number,
      min: 1,
      max: 1000,
      default: 1,
    },
    correctOptionIds: {
      type: [String],
      default: [],
      validate: {
        validator(values: unknown[]) {
          return values.length <= 20;
        },
        message: 'Exercise cannot contain more than 20 correct option ids.',
      },
    },
    acceptedAnswers: {
      type: [String],
      default: [],
      validate: {
        validator(values: unknown[]) {
          return values.length <= 50;
        },
        message: 'Exercise cannot contain more than 50 accepted answers.',
      },
    },
  },
  { _id: false },
);

const ExerciseSchema = new Schema(
  {
    lessonId: {
      type: Schema.Types.ObjectId,
      ref: 'Lesson',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['multiple_choice', 'text_input', 'listening', 'matching', 'ordering'],
      required: true,
      index: true,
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
    prompt: {
      type: ExercisePromptSchema,
      required: true,
    },
    options: {
      type: [ExerciseOptionSchema],
      default: [],
      validate: {
        validator(values: unknown[]) {
          return values.length <= 100;
        },
        message: 'Exercise cannot contain more than 100 options.',
      },
    },
    scoring: {
      type: ExerciseScoringSchema,
      default: null,
    },
    explanation: {
      type: String,
      trim: true,
      maxlength: 2000,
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

ExerciseSchema.index({ lessonId: 1, order: 1 });
ExerciseSchema.index({ lessonId: 1, publishState: 1, order: 1 });
ExerciseSchema.index({ type: 1, publishState: 1 });

export const ExerciseModel = mongoose.models.Exercise ?? model('Exercise', ExerciseSchema);
