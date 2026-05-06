import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const ForumThreadSchema = new Schema(
  {
    authorUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    languageId: {
      type: Schema.Types.ObjectId,
      ref: 'Language',
      default: null,
      index: true,
    },
    lessonId: {
      type: Schema.Types.ObjectId,
      ref: 'Lesson',
      default: null,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    moderationState: {
      type: String,
      enum: ['visible', 'hidden', 'flagged', 'removed'],
      default: 'visible',
      index: true,
    },
    replyCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    lastActivityAt: {
      type: Date,
      default: null,
    },
    lockedAt: {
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

ForumThreadSchema.index({ lessonId: 1, moderationState: 1, lastActivityAt: -1 });
ForumThreadSchema.index({ languageId: 1, moderationState: 1, lastActivityAt: -1 });
ForumThreadSchema.index({ authorUserId: 1, createdAt: -1 });

export const ForumThreadModel =
  mongoose.models.ForumThread ?? model('ForumThread', ForumThreadSchema);
