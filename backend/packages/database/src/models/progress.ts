import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const ProgressSchema = new Schema(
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
    lessonId: {
      type: Schema.Types.ObjectId,
      ref: 'Lesson',
      default: null,
      index: true,
    },
    scope: {
      type: String,
      enum: ['language', 'unit', 'lesson'],
      required: true,
      index: true,
    },
    completionPercentage: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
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
    lastActivityAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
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

ProgressSchema.index(
  { learnerId: 1, languageId: 1, unitId: 1, lessonId: 1, scope: 1 },
  { unique: true },
);
ProgressSchema.index({ learnerId: 1, lastActivityAt: -1 });
ProgressSchema.index({ languageId: 1, scope: 1, completionPercentage: -1 });

export const ProgressModel = mongoose.models.Progress ?? model('Progress', ProgressSchema);
