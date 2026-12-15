import mongoose from 'mongoose';

export const DELIVERY_REVIEW_STATUSES = ['PENDING', 'APPROVED', 'REVISION_REQUESTED'];

const deliverySchema = new mongoose.Schema(
  {
    contractId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contract',
      required: true,
    },
    freelancerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    note: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 3000,
    },
    deliveryUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    revisionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    reviewStatus: {
      type: String,
      required: true,
      enum: DELIVERY_REVIEW_STATUSES,
      default: 'PENDING',
    },
    reviewNote: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

deliverySchema.index({ contractId: 1, revisionNumber: 1 }, { unique: true });

export const Delivery = mongoose.model('Delivery', deliverySchema);
