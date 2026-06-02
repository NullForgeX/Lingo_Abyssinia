import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const NotificationSummarySchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    body: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
    actionUrl: {
      type: String,
      trim: true,
      maxlength: 2048,
      default: null,
    },
  },
  { _id: false },
);

const NotificationSchema = new Schema(
  {
    recipientUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    actorUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    type: {
      type: String,
      enum: [
        'lesson_completed',
        'quiz_result',
        'badge_awarded',
        'certificate_issued',
        'forum_reply',
        'content_alert',
      ],
      required: true,
      index: true,
    },
    sourceType: {
      type: String,
      enum: [
        'lesson',
        'exercise',
        'quiz_attempt',
        'progress',
        'badge',
        'certificate',
        'forum_thread',
        'forum_post',
        'system',
      ],
      default: null,
    },
    sourceId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    summary: {
      type: NotificationSummarySchema,
      required: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
    deletedAt: {
      type: Date,
      default: null,    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

NotificationSchema.index({ recipientUserId: 1, readAt: 1, createdAt: -1 });
NotificationSchema.index({ recipientUserId: 1, type: 1, createdAt: -1 });
NotificationSchema.index({ sourceType: 1, sourceId: 1 });

export const NotificationModel =
  mongoose.models.Notification ?? model('Notification', NotificationSchema);

