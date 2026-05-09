import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const SubmittedAnswerSchema = new Schema(
  {
    type: {
      type: String,
      enum: ['multiple_choice', 'text_input', 'listening', 'matching', 'ordering'],
      required: true,
    },
    exerciseId: {
      type: Schema.Types.ObjectId,
      ref: 'Exercise',
      required: true,
    },
    selectedOptionIds: {
      type: [String],
      default: undefined,
      validate: {
        validator(values: unknown[] | undefined) {
          return values === undefined || (values.length > 0 && values.length <= 20);
        },
        message: 'Multiple-choice answers must include between 1 and 20 selected option ids.',
      },
    },
    pairs: {
      type: [
        new Schema(
          {
            leftOptionId: {
              type: String,
              required: true,
              trim: true,
              maxlength: 80,
            },
            rightOptionId: {
              type: String,
              required: true,
              trim: true,
              maxlength: 80,
            },
          },
          { _id: false },
        ),
      ],
      default: undefined,
      validate: {
        validator(values: unknown[] | undefined) {
          return values === undefined || (values.length > 0 && values.length <= 100);
        },
        message: 'Matching answers must include between 1 and 100 pairs.',
      },
    },
    response: {
      type: String,
      trim: true,
      minlength: 1,
      maxlength: 2000,
      default: undefined,
    },
    orderedOptionIds: {
      type: [String],
      default: undefined,
      validate: {
        validator(values: unknown[] | undefined) {
          return values === undefined || (values.length > 0 && values.length <= 100);
        },
        message: 'Ordering answers must include between 1 and 100 option ids.',
      },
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
    passed: {
      type: Boolean,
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

const ExerciseFeedbackSchema = new Schema(
  {
    exerciseId: {
      type: Schema.Types.ObjectId,
      ref: 'Exercise',
      required: true,
    },
    type: {
      type: String,
      enum: ['multiple_choice', 'text_input', 'listening', 'matching', 'ordering'],
      required: true,
    },
    submittedAnswer: {
      type: SubmittedAnswerSchema,
      required: true,
    },
    isCorrect: {
      type: Boolean,
      required: true,
    },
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
    correctOptionIds: {
      type: [String],
      default: undefined,
      validate: {
        validator(values: unknown[] | undefined) {
          return values === undefined || values.length <= 100;
        },
        message: 'Exercise feedback cannot contain more than 100 correct option ids.',
      },
    },
    acceptedAnswers: {
      type: [String],
      default: undefined,
      validate: {
        validator(values: unknown[] | undefined) {
          return values === undefined || values.length <= 50;
        },
        message: 'Exercise feedback cannot contain more than 50 accepted answers.',
      },
    },
    explanation: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: undefined,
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
    feedback: {
      type: [ExerciseFeedbackSchema],
      default: [],
      validate: {
        validator(values: unknown[]) {
          return values.length <= 200;
        },
        message: 'Quiz attempt cannot contain more than 200 feedback items.',
      },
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
