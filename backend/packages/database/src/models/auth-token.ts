import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const AuthTokenSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: ['password_reset'],
      required: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    usedAt: {
      type: Date,
      default: null,
    },
    createdByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdFromIp: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

AuthTokenSchema.index({ userId: 1, type: 1, createdAt: -1 });
AuthTokenSchema.index({ expiresAt: 1 });

export const AuthTokenModel = mongoose.models.AuthToken ?? model('AuthToken', AuthTokenSchema);
