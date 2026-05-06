import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const UserBadgeSchema = new Schema(
  {
    learnerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    badgeId: {
      type: Schema.Types.ObjectId,
      ref: 'Badge',
      required: true,
      index: true,
    },
    awardedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    awardSourceType: {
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
    awardSourceId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    revokedAt: {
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

UserBadgeSchema.index(
  { learnerId: 1, badgeId: 1 },
  { unique: true, partialFilterExpression: { revokedAt: null, deletedAt: null } },
);
UserBadgeSchema.index({ learnerId: 1, awardedAt: -1 });
UserBadgeSchema.index({ badgeId: 1, awardedAt: -1 });

export const UserBadgeModel = mongoose.models.UserBadge ?? model('UserBadge', UserBadgeSchema);
