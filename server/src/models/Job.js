import mongoose from 'mongoose';
import { CURRENCY, MAX_AMOUNT_MINOR, MIN_AMOUNT_MINOR } from '../utils/money.js';
import { EXPERIENCE_LEVELS } from './User.js';

export const JOB_CATEGORIES = [
  'Web Development',
  'UI/UX Design',
  'Mobile Development',
  'Data Science',
  'AI & ML',
  'Content Writing',
  'Digital Marketing',
  'Other',
];

export const JOB_STATUSES = [
  'OPEN',
  'OFFERED',
  'IN_PROGRESS',
  'UNDER_REVIEW',
  'COMPLETED',
  'CANCELLED',
];

const jobSchema = new mongoose.Schema(
  {
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 140,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 20,
      maxlength: 5000,
    },
    category: {
      type: String,
      required: true,
      enum: JOB_CATEGORIES,
    },
    skills: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1 && arr.length <= 15,
        message: 'Provide between 1 and 15 skills.',
      },
    },
    budgetMinMinor: {
      type: Number,
      required: true,
      validate: {
        validator: (v) => Number.isSafeInteger(v) && v >= MIN_AMOUNT_MINOR && v <= MAX_AMOUNT_MINOR,
        message: 'Minimum budget must be an integer in paise within allowed bounds.',
      },
    },
    budgetMaxMinor: {
      type: Number,
      required: true,
      validate: {
        validator: (v) => Number.isSafeInteger(v) && v >= MIN_AMOUNT_MINOR && v <= MAX_AMOUNT_MINOR,
        message: 'Maximum budget must be an integer in paise within allowed bounds.',
      },
    },
    currency: {
      type: String,
      required: true,
      enum: [CURRENCY],
      default: CURRENCY,
      immutable: true,
    },
    durationDays: {
      type: Number,
      required: true,
      min: 1,
      max: 365,
      validate: {
        validator: Number.isSafeInteger,
        message: 'Duration must be an integer number of days.',
      },
    },
    experienceLevel: {
      type: String,
      required: true,
      enum: EXPERIENCE_LEVELS,
    },
    status: {
      type: String,
      required: true,
      enum: JOB_STATUSES,
      default: 'OPEN',
    },
    revision: {
      type: Number,
      required: true,
      default: 0,
    },
    demoKey: {
      type: String,
      sparse: true,
      unique: true,
    },
  },
  {
    timestamps: true,
  }
);

jobSchema.index({ status: 1, createdAt: -1 });
jobSchema.index({ clientId: 1, createdAt: -1 });
jobSchema.index({ category: 1, status: 1 });
jobSchema.index({ title: 'text', description: 'text', skills: 'text' });

export const Job = mongoose.model('Job', jobSchema);
