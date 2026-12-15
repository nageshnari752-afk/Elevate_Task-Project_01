import mongoose from 'mongoose';
import { MAX_AMOUNT_MINOR, MIN_AMOUNT_MINOR } from '../utils/money.js';

export const BID_STATUSES = ['PENDING', 'OFFERED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN'];

const bidSchema = new mongoose.Schema(
  {
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
    },
    freelancerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    proposal: {
      type: String,
      required: true,
      trim: true,
      minlength: 20,
      maxlength: 3000,
    },
    amountMinor: {
      type: Number,
      required: true,
      validate: {
        validator: (v) => Number.isSafeInteger(v) && v >= MIN_AMOUNT_MINOR && v <= MAX_AMOUNT_MINOR,
        message: 'Bid amount must be an integer in paise within allowed bounds.',
      },
    },
    deliveryDays: {
      type: Number,
      required: true,
      min: 1,
      max: 365,
      validate: {
        validator: Number.isSafeInteger,
        message: 'Delivery days must be an integer.',
      },
    },
    status: {
      type: String,
      required: true,
      enum: BID_STATUSES,
      default: 'PENDING',
    },
  },
  {
    timestamps: true,
  }
);

bidSchema.index({ jobId: 1, freelancerId: 1 }, { unique: true });
bidSchema.index({ jobId: 1, status: 1 });
bidSchema.index({ freelancerId: 1, createdAt: -1 });

export const Bid = mongoose.model('Bid', bidSchema);
