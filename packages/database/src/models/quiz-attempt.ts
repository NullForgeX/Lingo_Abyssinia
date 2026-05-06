import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const SubmittedAnswerSchema = new Schema(
  {
    exerciseId: {
      type: Schema.Types.ObjectId,
      ref: 'Exercise',
      required: true,
    },
    value: {
      type: Schema.Types.Mixed,
      required: true,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false },
);

const ScoreSummarySchema = new Schema(
  {
    score: {
      type: Number,
      min: 0,
      max: 1000,
      required: true,
    },
    maxScore: {
      type: Number,
      min: 1,
      max: 1000,
      required: true,
    },
    percentage: {
      type: Number,
      min: 0,
      max: 100,
      required: true,
    },
    correctCount: {
      type: Number,
      min: 0,
      default: null,
    },
    totalCount: {
      type: Number,
      min: 0,
      default: null,
    },
  },
  { _id: false },
);

const QuizAttemptSchema = new Schema(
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
      required: true,
      index: true,
    },
    exerciseIds: {
      type: [Schema.Types.ObjectId],
      ref: 'Exercise',
      required: true,
      validate: {
        validator(values: unknown[]) {
          return values.length > 0 && values.length <= 200;
        },
        message: 'Quiz attempt must reference between 1 and 200 exercises.',
      },
    },
    attemptNumber: {
      type: Number,
      required: true,
      min: 1,
      default: 1,
    },
    status: {
      type: String,
      enum: ['in_progress', 'submitted', 'scored', 'abandoned'],
      default: 'in_progress',
      index: true,
    },
    answers: {
      type: [SubmittedAnswerSchema],
      default: [],
      validate: {
        validator(values: unknown[]) {
          return values.length <= 200;
        },
        message: 'Quiz attempt cannot contain more than 200 answers.',
      },
    },
    scoreSummary: {
      type: ScoreSummarySchema,
      default: null,
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    scoredAt: {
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

QuizAttemptSchema.index({ learnerId: 1, lessonId: 1, attemptNumber: -1 });
QuizAttemptSchema.index({ learnerId: 1, status: 1, updatedAt: -1 });
QuizAttemptSchema.index({ lessonId: 1, status: 1, updatedAt: -1 });
QuizAttemptSchema.index({ languageId: 1, learnerId: 1, updatedAt: -1 });

export const QuizAttemptModel =
  mongoose.models.QuizAttempt ?? model('QuizAttempt', QuizAttemptSchema);
