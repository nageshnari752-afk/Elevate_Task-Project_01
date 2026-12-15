import mongoose from 'mongoose';

export const CONTRACT_EVENT_TYPES = [
  'CONTRACT_OFFERED',
  'CONTRACT_ACCEPTED',
  'CONTRACT_DECLINED',
  'CONTRACT_REVOKED',
  'PROGRESS_UPDATED',
  'DELIVERY_SUBMITTED',
  'REVISION_REQUESTED',
  'WORK_APPROVED',
];

const contractEventSchema = new mongoose.Schema({
  contractId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Contract',
    required: true,
  },
  actorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  eventType: {
    type: String,
    required: true,
    enum: CONTRACT_EVENT_TYPES,
  },
  statusFrom: {
    type: String,
    default: null,
  },
  statusTo: {
    type: String,
    required: true,
  },
  note: {
    type: String,
    trim: true,
    maxlength: 1500,
    default: '',
  },
  progress: {
    type: Number,
    min: 0,
    max: 100,
    default: 0,
  },
  timestamp: {
    type: Date,
    required: true,
    default: Date.now,
  },
});

contractEventSchema.index({ contractId: 1, timestamp: -1 });

export const ContractEvent = mongoose.model('ContractEvent', contractEventSchema);
