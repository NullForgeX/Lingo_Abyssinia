import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const ForumPostSchema = new Schema(
  {
    threadId: {
      type: Schema.Types.ObjectId,
      ref: 'ForumThread',
      required: true,
      index: true,
    },
    authorUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    parentPostId: {
      type: Schema.Types.ObjectId,
      ref: 'ForumPost',
      default: null,
      index: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 5000,
    },
    moderationState: {
      type: String,
      enum: ['visible', 'hidden', 'flagged', 'removed'],
      default: 'visible',
      index: true,
    },
    moderatedAt: {
      type: Date,
      default: null,
    },
    moderatedByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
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

ForumPostSchema.index({ threadId: 1, moderationState: 1, createdAt: 1 });
ForumPostSchema.index({ authorUserId: 1, createdAt: -1 });
ForumPostSchema.index({ parentPostId: 1, createdAt: 1 });

export const ForumPostModel = mongoose.models.ForumPost ?? model('ForumPost', ForumPostSchema);
