import mongoose from 'mongoose';

const stripeEventSchema = new mongoose.Schema({
  stripeEventId: {
    type: String,
    required: true,
    unique: true,
  },
  processedAt: {
    type: Date,
    required: true,
    default: Date.now,
  },
});

export const StripeEvent = mongoose.model('StripeEvent', stripeEventSchema);
