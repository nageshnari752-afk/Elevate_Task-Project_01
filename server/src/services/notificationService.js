import { Notification } from '../models/index.js';
import { emitToUser } from '../sockets/realtime.js';
import { notFound } from '../utils/errors.js';

export function serializeNotification(doc) {
  return {
    id: doc._id.toString(),
    recipientId: doc.recipientId.toString(),
    type: doc.type,
    message: doc.message,
    entityType: doc.entityType,
    entityId: doc.entityId.toString(),
    link: doc.link,
    readAt: doc.readAt,
    createdAt: doc.createdAt,
  };
}

export async function createNotificationInSession(
  { recipientId, type, message, entityType, entityId, link },
  session
) {
  const [created] = await Notification.create(
    [
      {
        recipientId,
        type,
        message,
        entityType,
        entityId,
        link,
      },
    ],
    session ? { session } : undefined
  );
  return created;
}

export function publishNotification(notificationDoc) {
  if (!notificationDoc) return;
  emitToUser(notificationDoc.recipientId, 'notification:new', serializeNotification(notificationDoc));
}

export async function listNotifications({ userId, unread, page, limit }) {
  const filter = { recipientId: userId };
  if (unread === true) {
    filter.readAt = null;
  } else if (unread === false) {
    filter.readAt = { $ne: null };
  }

  const skip = (page - 1) * limit;
  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipientId: userId, readAt: null }),
  ]);

  return {
    data: items.map(serializeNotification),
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function markNotificationRead({ notificationId, userId }) {
  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, recipientId: userId },
    { $set: { readAt: new Date() } },
    { new: true }
  );
  if (!updated) {
    throw notFound('Notification not found.');
  }
  return serializeNotification(updated);
}

export async function markAllNotificationsRead({ userId }) {
  const result = await Notification.updateMany(
    { recipientId: userId, readAt: null },
    { $set: { readAt: new Date() } }
  );
  return { modifiedCount: result.modifiedCount };
}
