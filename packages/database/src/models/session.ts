import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const SessionSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    refreshTokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    userAgent: {
      type: String,
      default: null,
    },
    ipAddress: {
      type: String,
      default: null,
    },
    lastUsedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    revokedByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    revokeReason: {
      type: String,
      enum: ['logout', 'admin_revoked', 'password_changed', 'user_suspended'],
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

SessionSchema.index({ userId: 1, createdAt: -1 });
SessionSchema.index({ expiresAt: 1 });
SessionSchema.index({ userId: 1, revokedAt: 1 });

export const SessionModel = mongoose.models.Session ?? model('Session', SessionSchema);
