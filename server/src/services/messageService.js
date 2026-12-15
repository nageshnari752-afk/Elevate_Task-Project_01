import { runInTransaction } from '../config/db.js';
import { Contract, Message } from '../models/index.js';
import { conflict } from '../utils/errors.js';
import { emitToContract } from '../sockets/realtime.js';
import { assertContractParticipant } from './contractService.js';
import { createNotificationInSession, publishNotification } from './notificationService.js';

const MESSAGING_ALLOWED_STATUSES = new Set([
  'OFFERED',
  'ACTIVE',
  'SUBMITTED',
  'REVISION_REQUESTED',
]);

export function serializeMessage(doc) {
  const sender =
    doc.senderId && typeof doc.senderId === 'object' && doc.senderId.name
      ? { id: doc.senderId._id.toString(), name: doc.senderId.name, role: doc.senderId.role }
      : undefined;

  return {
    id: doc._id.toString(),
    contractId: doc.contractId.toString(),
    senderId: sender ? sender.id : doc.senderId.toString(),
    ...(sender ? { sender } : {}),
    text: doc.text,
    createdAt: doc.createdAt,
  };
}

export async function listMessages(contractId, userId, { before, limit }) {
  await assertContractParticipant(contractId, userId);

  const filter = { contractId };
  if (before) {
    filter.createdAt = { $lt: new Date(before) };
  }

  const rows = await Message.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit + 1)
    .populate('senderId', 'name role');

  const hasMore = rows.length > limit;
  const sliced = hasMore ? rows.slice(0, limit) : rows;
  // Return oldest-to-newest for display convenience
  const ordered = sliced.reverse();
  const nextCursor = hasMore ? ordered[0].createdAt.toISOString() : null;

  return {
    data: ordered.map(serializeMessage),
    pagination: {
      limit,
      hasMore,
      nextCursor,
    },
  };
}

export async function sendMessage(contractId, senderUser, { text }) {
  return runInTransaction(async (session, onCommit) => {
    const contract = await assertContractParticipant(contractId, senderUser._id, session);

    if (!MESSAGING_ALLOWED_STATUSES.has(contract.status)) {
      throw conflict(
        'Messaging is read-only for completed, declined, or cancelled contracts.',
        'MESSAGING_READ_ONLY'
      );
    }

    // Re-check status inside conditional findOne to prevent race with completion/decline
    const activeContract = await Contract.findOne({
      _id: contract._id,
      status: { $in: Array.from(MESSAGING_ALLOWED_STATUSES) },
    }).session(session);
    if (!activeContract) {
      throw conflict('Messaging is closed for this contract.', 'MESSAGING_READ_ONLY');
    }

    const [createdMessage] = await Message.create(
      [
        {
          contractId: contract._id,
          senderId: senderUser._id,
          text,
          createdAt: new Date(),
        },
      ],
      { session }
    );

    const recipientId =
      contract.clientId.toString() === senderUser._id.toString()
        ? contract.freelancerId
        : contract.clientId;

    const notif = await createNotificationInSession(
      {
        recipientId,
        type: 'MESSAGE_RECEIVED',
        message: `New message from ${senderUser.name} on "${contract.titleSnapshot}".`,
        entityType: 'contract',
        entityId: contract._id,
        link: `/messages/${contract._id.toString()}`,
      },
      session
    );

    const serialized = {
      id: createdMessage._id.toString(),
      contractId: createdMessage.contractId.toString(),
      senderId: senderUser._id.toString(),
      sender: {
        id: senderUser._id.toString(),
        name: senderUser.name,
        role: senderUser.role,
      },
      text: createdMessage.text,
      createdAt: createdMessage.createdAt,
    };

    onCommit(() => {
      emitToContract(contract._id, 'message:new', serialized);
      publishNotification(notif);
    });

    return serialized;
  });
}
