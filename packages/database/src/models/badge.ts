import mongoose from 'mongoose';

import { MediaReferenceSchema } from './language.js';

const { Schema, model } = mongoose;

const BadgeSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 120,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
      index: true,
    },
    criteriaSummary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    points: {
      type: Number,
      min: 0,
      max: 100_000,
      default: 0,
    },
    iconMedia: {
      type: MediaReferenceSchema,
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

BadgeSchema.index({ status: 1, name: 1 });
BadgeSchema.index({ deletedAt: 1, createdAt: -1 });

export const BadgeModel = mongoose.models.Badge ?? model('Badge', BadgeSchema);
