import mongoose from 'mongoose';
import { CURRENCY, MAX_AMOUNT_MINOR, MIN_AMOUNT_MINOR } from '../utils/money.js';

export const PAYMENT_STATUSES = ['UNPAID', 'PENDING', 'PAID', 'FAILED'];

const paymentSchema = new mongoose.Schema(
  {
    contractId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contract',
      required: true,
      unique: true,
    },
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amountMinor: {
      type: Number,
      required: true,
      validate: {
        validator: (v) => Number.isSafeInteger(v) && v >= MIN_AMOUNT_MINOR && v <= MAX_AMOUNT_MINOR,
        message: 'Payment amount must be an integer in paise.',
      },
    },
    currency: {
      type: String,
      required: true,
      enum: [CURRENCY],
      default: CURRENCY,
      immutable: true,
    },
    status: {
      type: String,
      required: true,
      enum: PAYMENT_STATUSES,
      default: 'UNPAID',
    },
    stripeSessionId: {
      type: String,
      default: null,
    },
    stripePaymentIntentId: {
      type: String,
      default: null,
    },
    paidAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const Payment = mongoose.model('Payment', paymentSchema);
