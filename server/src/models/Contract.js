import mongoose from 'mongoose';
import { CURRENCY, MAX_AMOUNT_MINOR, MIN_AMOUNT_MINOR } from '../utils/money.js';

export const CONTRACT_STATUSES = [
  'OFFERED',
  'ACTIVE',
  'SUBMITTED',
  'REVISION_REQUESTED',
  'COMPLETED',
  'DECLINED',
  'CANCELLED',
];

const contractSchema = new mongoose.Schema(
  {
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
    },
    bidId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bid',
      required: true,
      unique: true,
    },
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    freelancerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    titleSnapshot: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    scopeSnapshot: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },
    amountMinor: {
      type: Number,
      required: true,
      validate: {
        validator: (v) => Number.isSafeInteger(v) && v >= MIN_AMOUNT_MINOR && v <= MAX_AMOUNT_MINOR,
        message: 'Contract amount must be an integer in paise within allowed bounds.',
      },
    },
    currency: {
      type: String,
      required: true,
      enum: [CURRENCY],
      default: CURRENCY,
      immutable: true,
    },
    deliveryDays: {
      type: Number,
      required: true,
      min: 1,
      max: 365,
    },
    status: {
      type: String,
      required: true,
      enum: CONTRACT_STATUSES,
      default: 'OFFERED',
    },
    isCurrent: {
      type: Boolean,
      required: true,
      default: true,
    },
    progress: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
      default: 0,
    },
    clientSelectedAt: {
      type: Date,
      required: true,
    },
    freelancerAcceptedAt: {
      type: Date,
      default: null,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    dueAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

contractSchema.index(
  { jobId: 1 },
  {
    unique: true,
    partialFilterExpression: { isCurrent: true },
  }
);
contractSchema.index({ clientId: 1, status: 1, createdAt: -1 });
contractSchema.index({ freelancerId: 1, status: 1, createdAt: -1 });

export const Contract = mongoose.model('Contract', contractSchema);
