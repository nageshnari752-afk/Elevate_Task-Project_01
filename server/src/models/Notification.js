import mongoose from 'mongoose';

export const NOTIFICATION_TYPES = [
  'BID_RECEIVED',
  'BID_REJECTED',
  'JOB_CANCELLED',
  'CONTRACT_OFFERED',
  'CONTRACT_ACCEPTED',
  'CONTRACT_DECLINED',
  'CONTRACT_REVOKED',
  'DELIVERY_SUBMITTED',
  'REVISION_REQUESTED',
  'WORK_APPROVED',
  'MESSAGE_RECEIVED',
];

const notificationSchema = new mongoose.Schema({
  recipientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  type: {
    type: String,
    required: true,
    enum: NOTIFICATION_TYPES,
  },
  message: {
    type: String,
    required: true,
    trim: true,
    maxlength: 500,
  },
  entityType: {
    type: String,
    required: true,
    enum: ['job', 'bid', 'contract', 'message'],
  },
  entityId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
  },
  link: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200,
  },
  readAt: {
    type: Date,
    default: null,
  },
  createdAt: {
    type: Date,
    required: true,
    default: Date.now,
  },
});

notificationSchema.index({ recipientId: 1, readAt: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
