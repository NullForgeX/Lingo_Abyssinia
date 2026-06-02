import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const MediaReferenceSchema = new Schema(
  {
    type: {
      type: String,
      enum: ['image', 'audio', 'file'],
      required: true,
    },
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,
    },
    mimeType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    sizeBytes: {
      type: Number,
      min: 1,
      max: 100_000_000,
      default: null,
    },
    durationSeconds: {
      type: Number,
      min: 0,
      max: 86_400,
      default: null,
    },
    width: {
      type: Number,
      min: 1,
      max: 20_000,
      default: null,
    },
    height: {
      type: Number,
      min: 1,
      max: 20_000,
      default: null,
    },
    altText: {
      type: String,
      trim: true,
      maxlength: 240,
      default: null,
    },
    caption: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
  },
  { _id: false },
);

const ProficiencyLevelSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    order: {
      type: Number,
      required: true,
      min: 0,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
  },
  { _id: false },
);

const LanguageSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 120,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    nativeName: {
      type: String,
      trim: true,
      maxlength: 160,
      default: null,
    },
    summary: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: null,
    },
    script: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    proficiencyLevels: {
      type: [ProficiencyLevelSchema],
      validate: {
        validator(levels: unknown[]) {
          return levels.length > 0 && levels.length <= 12;
        },
        message: 'Language must define between 1 and 12 proficiency levels.',
      },
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'inactive',
      index: true,
    },
    primaryMedia: {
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

LanguageSchema.index({ status: 1, name: 1 });
LanguageSchema.index({ deletedAt: 1, createdAt: -1 });

export const LanguageModel = mongoose.models.Language ?? model('Language', LanguageSchema);
export { MediaReferenceSchema };
