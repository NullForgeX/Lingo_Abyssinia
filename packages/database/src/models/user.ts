import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const UserSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    displayName: {
      type: String,
      trim: true,
      default: null,
    },
    role: {
      type: String,
      enum: ['learner', 'content_manager', 'system_admin'],
      default: 'learner',
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
      index: true,
    },
    avatarUrl: {
      type: String,
      default: null,
    },
    suspendedAt: {
      type: Date,
      default: null,
    },
    suspendedByUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    suspensionReason: {
      type: String,
      trim: true,
      default: null,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

UserSchema.index({ role: 1, status: 1 });
UserSchema.index({ status: 1, createdAt: -1 });

export const UserModel = mongoose.models.User ?? model('User', UserSchema);
