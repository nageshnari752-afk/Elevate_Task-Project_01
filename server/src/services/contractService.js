import { runInTransaction } from '../config/db.js';
import {
  Bid,
  Contract,
  ContractEvent,
  Delivery,
  Job,
  Payment,
} from '../models/index.js';
import { conflict, forbidden, notFound } from '../utils/errors.js';
import { emitToContract, emitToUser } from '../sockets/realtime.js';
import { createNotificationInSession, publishNotification } from './notificationService.js';

function serializeParticipant(userDoc) {
  if (!userDoc || typeof userDoc !== 'object' || !userDoc.name) return undefined;
  return {
    id: userDoc._id.toString(),
    name: userDoc.name,
    location: userDoc.location || '',
    skills: userDoc.skills || [],
    experienceLevel: userDoc.experienceLevel || '',
  };
}

export function serializeContract(doc, extras = {}) {
  const client = serializeParticipant(doc.clientId);
  const freelancer = serializeParticipant(doc.freelancerId);
  const now = new Date();
  const isTerminalOrInactive = ['COMPLETED', 'DECLINED', 'CANCELLED'].includes(doc.status);
  const isOverdue = Boolean(!isTerminalOrInactive && doc.dueAt && now > new Date(doc.dueAt));

  return {
    id: doc._id.toString(),
    jobId: doc.jobId.toString(),
    bidId: doc.bidId.toString(),
    clientId: client ? client.id : doc.clientId.toString(),
    freelancerId: freelancer ? freelancer.id : doc.freelancerId.toString(),
    ...(client ? { client } : {}),
    ...(freelancer ? { freelancer } : {}),
    titleSnapshot: doc.titleSnapshot,
    scopeSnapshot: doc.scopeSnapshot,
    amountMinor: doc.amountMinor,
    currency: doc.currency,
    deliveryDays: doc.deliveryDays,
    status: doc.status,
    isCurrent: doc.isCurrent,
    progress: doc.progress,
    isOverdue,
    clientSelectedAt: doc.clientSelectedAt,
    freelancerAcceptedAt: doc.freelancerAcceptedAt,
    startedAt: doc.startedAt,
    dueAt: doc.dueAt,
    completedAt: doc.completedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    ...extras,
  };
}

export function serializeDelivery(doc) {
  return {
    id: doc._id.toString(),
    contractId: doc.contractId.toString(),
    freelancerId: doc.freelancerId.toString(),
    note: doc.note,
    deliveryUrl: doc.deliveryUrl || '',
    revisionNumber: doc.revisionNumber,
    reviewStatus: doc.reviewStatus,
    reviewNote: doc.reviewNote || '',
    reviewedAt: doc.reviewedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function serializeEvent(doc) {
  const actor =
    doc.actorId && typeof doc.actorId === 'object' && doc.actorId.name
      ? { id: doc.actorId._id.toString(), name: doc.actorId.name, role: doc.actorId.role }
      : undefined;

  return {
    id: doc._id.toString(),
    contractId: doc.contractId.toString(),
    actorId: actor ? actor.id : doc.actorId.toString(),
    ...(actor ? { actor } : {}),
    eventType: doc.eventType,
    statusFrom: doc.statusFrom,
    statusTo: doc.statusTo,
    note: doc.note || '',
    progress: doc.progress,
    timestamp: doc.timestamp,
  };
}

function emitContractUpdate(contract) {
  const payload = {
    contractId: contract._id.toString(),
    status: contract.status,
    progress: contract.progress,
  };
  emitToContract(contract._id, 'contract:updated', payload);
  emitToUser(contract.clientId, 'contract:updated', payload);
  emitToUser(contract.freelancerId, 'contract:updated', payload);
}

export async function assertContractParticipant(contractId, userId, session = null) {
  const query = Contract.findById(contractId);
  if (session) query.session(session);
  const contract = await query;
  if (!contract) {
    throw notFound('Contract not found.');
  }
  const uid = userId.toString();
  if (contract.clientId.toString() !== uid && contract.freelancerId.toString() !== uid) {
    throw forbidden('You are not a participant in this contract.');
  }
  return contract;
}

export async function listContracts(userId, { status, page, limit }) {
  const filter = {
    $or: [{ clientId: userId }, { freelancerId: userId }],
  };
  if (status) {
    filter.status = status;
  }

  const skip = (page - 1) * limit;
  const [contracts, total] = await Promise.all([
    Contract.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('clientId', 'name location')
      .populate('freelancerId', 'name location skills experienceLevel'),
    Contract.countDocuments(filter),
  ]);

  return {
    data: contracts.map((c) => serializeContract(c)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getContractDetail(contractId, userId) {
  const contract = await Contract.findById(contractId)
    .populate('clientId', 'name location')
    .populate('freelancerId', 'name location skills experienceLevel');

  if (!contract) {
    throw notFound('Contract not found.');
  }

  const uid = userId.toString();
  if (contract.clientId._id.toString() !== uid && contract.freelancerId._id.toString() !== uid) {
    throw forbidden('You are not a participant in this contract.');
  }

  const [latestDelivery, payment] = await Promise.all([
    Delivery.findOne({ contractId: contract._id }).sort({ revisionNumber: -1 }),
    Payment.findOne({ contractId: contract._id }),
  ]);

  return serializeContract(contract, {
    latestDelivery: latestDelivery ? serializeDelivery(latestDelivery) : null,
    payment: payment
      ? {
          id: payment._id.toString(),
          status: payment.status,
          amountMinor: payment.amountMinor,
          currency: payment.currency,
          paidAt: payment.paidAt,
        }
      : null,
  });
}

export async function acceptContract(contractId, freelancerId) {
  return runInTransaction(async (session, onCommit) => {
    const existing = await Contract.findById(contractId).session(session);
    if (!existing) throw notFound('Contract not found.');
    if (existing.freelancerId.toString() !== freelancerId.toString()) {
      throw forbidden('Only the assigned freelancer can accept this contract offer.');
    }

    const now = new Date();
    const dueAt = new Date(now.getTime() + existing.deliveryDays * 24 * 60 * 60 * 1000);

    const updatedContract = await Contract.findOneAndUpdate(
      { _id: existing._id, freelancerId, status: 'OFFERED', isCurrent: true },
      {
        $set: {
          status: 'ACTIVE',
          freelancerAcceptedAt: now,
          startedAt: now,
          dueAt,
        },
      },
      { new: true, session }
    );
    if (!updatedContract) {
      throw conflict('This contract offer is no longer pending acceptance.', 'INVALID_STATE_TRANSITION');
    }

    const acceptedBid = await Bid.findOneAndUpdate(
      { _id: existing.bidId, status: 'OFFERED' },
      { $set: { status: 'ACCEPTED' } },
      { new: true, session }
    );
    if (!acceptedBid) {
      throw conflict('Associated bid is not in OFFERED state.', 'INVALID_STATE_TRANSITION');
    }

    const otherPendingBids = await Bid.find({
      jobId: existing.jobId,
      _id: { $ne: existing.bidId },
      status: 'PENDING',
    }).session(session);

    if (otherPendingBids.length > 0) {
      await Bid.updateMany(
        { jobId: existing.jobId, _id: { $ne: existing.bidId }, status: 'PENDING' },
        { $set: { status: 'REJECTED' } },
        { session }
      );
      for (const bid of otherPendingBids) {
        const rejNotif = await createNotificationInSession(
          {
            recipientId: bid.freelancerId,
            type: 'BID_REJECTED',
            message: `Another freelancer was hired for "${existing.titleSnapshot}".`,
            entityType: 'job',
            entityId: existing.jobId,
            link: '/freelancer/bids',
          },
          session
        );
        onCommit(() => publishNotification(rejNotif));
      }
    }

    const updatedJob = await Job.findOneAndUpdate(
      { _id: existing.jobId, status: 'OFFERED' },
      { $set: { status: 'IN_PROGRESS' }, $inc: { revision: 1 } },
      { new: true, session }
    );
    if (!updatedJob) {
      throw conflict('Associated project is not in OFFERED state.', 'INVALID_STATE_TRANSITION');
    }

    await ContractEvent.create(
      [
        {
          contractId: updatedContract._id,
          actorId: freelancerId,
          eventType: 'CONTRACT_ACCEPTED',
          statusFrom: 'OFFERED',
          statusTo: 'ACTIVE',
          note: 'Freelancer accepted contract terms and started work.',
          progress: 0,
          timestamp: now,
        },
      ],
      { session }
    );

    const clientNotif = await createNotificationInSession(
      {
        recipientId: existing.clientId,
        type: 'CONTRACT_ACCEPTED',
        message: `Your contract offer for "${existing.titleSnapshot}" was accepted.`,
        entityType: 'contract',
        entityId: updatedContract._id,
        link: `/contracts/${updatedContract._id.toString()}`,
      },
      session
    );

    onCommit(() => {
      publishNotification(clientNotif);
      emitContractUpdate(updatedContract);
    });

    return serializeContract(updatedContract);
  });
}

export async function declineContract(contractId, freelancerId) {
  return runInTransaction(async (session, onCommit) => {
    const existing = await Contract.findById(contractId).session(session);
    if (!existing) throw notFound('Contract not found.');
    if (existing.freelancerId.toString() !== freelancerId.toString()) {
      throw forbidden('Only the assigned freelancer can decline this contract offer.');
    }

    const updatedContract = await Contract.findOneAndUpdate(
      { _id: existing._id, freelancerId, status: 'OFFERED', isCurrent: true },
      { $set: { status: 'DECLINED', isCurrent: false } },
      { new: true, session }
    );
    if (!updatedContract) {
      throw conflict('Only an offered contract can be declined.', 'INVALID_STATE_TRANSITION');
    }

    const rejectedBid = await Bid.findOneAndUpdate(
      { _id: existing.bidId, status: 'OFFERED' },
      { $set: { status: 'REJECTED' } },
      { new: true, session }
    );
    if (!rejectedBid) {
      throw conflict('Associated bid is not in OFFERED state.', 'INVALID_STATE_TRANSITION');
    }

    const reopenedJob = await Job.findOneAndUpdate(
      { _id: existing.jobId, status: 'OFFERED' },
      { $set: { status: 'OPEN' }, $inc: { revision: 1 } },
      { new: true, session }
    );
    if (!reopenedJob) {
      throw conflict('Associated project is not in OFFERED state.', 'INVALID_STATE_TRANSITION');
    }

    await ContractEvent.create(
      [
        {
          contractId: updatedContract._id,
          actorId: freelancerId,
          eventType: 'CONTRACT_DECLINED',
          statusFrom: 'OFFERED',
          statusTo: 'DECLINED',
          note: 'Freelancer declined contract offer; project reopened.',
          progress: 0,
          timestamp: new Date(),
        },
      ],
      { session }
    );

    const clientNotif = await createNotificationInSession(
      {
        recipientId: existing.clientId,
        type: 'CONTRACT_DECLINED',
        message: `Contract offer for "${existing.titleSnapshot}" was declined. Your project is open again.`,
        entityType: 'job',
        entityId: existing.jobId,
        link: `/client/jobs/${existing.jobId.toString()}/bids`,
      },
      session
    );

    onCommit(() => {
      publishNotification(clientNotif);
      emitContractUpdate(updatedContract);
    });

    return serializeContract(updatedContract);
  });
}

export async function revokeContract(contractId, clientId) {
  return runInTransaction(async (session, onCommit) => {
    const existing = await Contract.findById(contractId).session(session);
    if (!existing) throw notFound('Contract not found.');
    if (existing.clientId.toString() !== clientId.toString()) {
      throw forbidden('Only the project client can revoke this contract offer.');
    }

    const updatedContract = await Contract.findOneAndUpdate(
      { _id: existing._id, clientId, status: 'OFFERED', isCurrent: true },
      { $set: { status: 'CANCELLED', isCurrent: false } },
      { new: true, session }
    );
    if (!updatedContract) {
      throw conflict('Only an unaccepted contract offer can be revoked.', 'INVALID_STATE_TRANSITION');
    }

    const rejectedBid = await Bid.findOneAndUpdate(
      { _id: existing.bidId, status: 'OFFERED' },
      { $set: { status: 'REJECTED' } },
      { new: true, session }
    );
    if (!rejectedBid) {
      throw conflict('Associated bid is not in OFFERED state.', 'INVALID_STATE_TRANSITION');
    }

    const reopenedJob = await Job.findOneAndUpdate(
      { _id: existing.jobId, status: 'OFFERED' },
      { $set: { status: 'OPEN' }, $inc: { revision: 1 } },
      { new: true, session }
    );
    if (!reopenedJob) {
      throw conflict('Associated project is not in OFFERED state.', 'INVALID_STATE_TRANSITION');
    }

    await ContractEvent.create(
      [
        {
          contractId: updatedContract._id,
          actorId: clientId,
          eventType: 'CONTRACT_REVOKED',
          statusFrom: 'OFFERED',
          statusTo: 'CANCELLED',
          note: 'Client revoked unaccepted contract offer; project reopened.',
          progress: 0,
          timestamp: new Date(),
        },
      ],
      { session }
    );

    const freelancerNotif = await createNotificationInSession(
      {
        recipientId: existing.freelancerId,
        type: 'CONTRACT_REVOKED',
        message: `The contract offer for "${existing.titleSnapshot}" was revoked by the client.`,
        entityType: 'contract',
        entityId: updatedContract._id,
        link: `/contracts/${updatedContract._id.toString()}`,
      },
      session
    );

    onCommit(() => {
      publishNotification(freelancerNotif);
      emitContractUpdate(updatedContract);
    });

    return serializeContract(updatedContract);
  });
}

export async function updateProgress(contractId, freelancerId, { progress, note }) {
  return runInTransaction(async (session, onCommit) => {
    const existing = await Contract.findById(contractId).session(session);
    if (!existing) throw notFound('Contract not found.');
    if (existing.freelancerId.toString() !== freelancerId.toString()) {
      throw forbidden('Only the assigned freelancer can update progress.');
    }
    if (!['ACTIVE', 'REVISION_REQUESTED'].includes(existing.status)) {
      throw conflict(
        'Progress can only be updated while the contract is active or revision is requested.',
        'INVALID_STATE_TRANSITION'
      );
    }
    if (progress < existing.progress) {
      throw conflict(
        `Progress cannot decrease below ${existing.progress}%.`,
        'INVALID_PROGRESS_TRANSITION'
      );
    }

    const updated = await Contract.findOneAndUpdate(
      {
        _id: existing._id,
        freelancerId,
        status: { $in: ['ACTIVE', 'REVISION_REQUESTED'] },
        progress: { $lte: progress },
      },
      { $set: { progress } },
      { new: true, session }
    );

    if (!updated) {
      throw conflict('Contract state changed concurrently. Please refresh.', 'CONCURRENT_UPDATE');
    }

    await ContractEvent.create(
      [
        {
          contractId: updated._id,
          actorId: freelancerId,
          eventType: 'PROGRESS_UPDATED',
          statusFrom: updated.status,
          statusTo: updated.status,
          note,
          progress,
          timestamp: new Date(),
        },
      ],
      { session }
    );

    onCommit(() => emitContractUpdate(updated));

    return serializeContract(updated);
  });
}

export async function submitDelivery(contractId, freelancerId, { note, deliveryUrl }) {
  return runInTransaction(async (session, onCommit) => {
    const existing = await Contract.findById(contractId).session(session);
    if (!existing) throw notFound('Contract not found.');
    if (existing.freelancerId.toString() !== freelancerId.toString()) {
      throw forbidden('Only the assigned freelancer can submit work.');
    }

    const updatedContract = await Contract.findOneAndUpdate(
      {
        _id: existing._id,
        freelancerId,
        status: { $in: ['ACTIVE', 'REVISION_REQUESTED'] },
      },
      { $set: { status: 'SUBMITTED', progress: 100 } },
      { new: true, session }
    );

    if (!updatedContract) {
      throw conflict(
        'Work can only be submitted when the contract is active or revision is requested.',
        'INVALID_STATE_TRANSITION'
      );
    }

    const priorCount = await Delivery.countDocuments({ contractId: existing._id }).session(session);
    const revisionNumber = priorCount + 1;

    const [delivery] = await Delivery.create(
      [
        {
          contractId: existing._id,
          freelancerId,
          note,
          deliveryUrl: deliveryUrl || '',
          revisionNumber,
          reviewStatus: 'PENDING',
        },
      ],
      { session }
    );

    const updatedJob = await Job.findOneAndUpdate(
      { _id: existing.jobId, status: 'IN_PROGRESS' },
      { $set: { status: 'UNDER_REVIEW' }, $inc: { revision: 1 } },
      { new: true, session }
    );
    if (!updatedJob) {
      throw conflict('Project state is inconsistent for delivery submission.', 'INVALID_STATE_TRANSITION');
    }

    await ContractEvent.create(
      [
        {
          contractId: updatedContract._id,
          actorId: freelancerId,
          eventType: 'DELIVERY_SUBMITTED',
          statusFrom: existing.status,
          statusTo: 'SUBMITTED',
          note: `Submitted delivery #${revisionNumber}: ${note.slice(0, 200)}`,
          progress: 100,
          timestamp: new Date(),
        },
      ],
      { session }
    );

    const clientNotif = await createNotificationInSession(
      {
        recipientId: existing.clientId,
        type: 'DELIVERY_SUBMITTED',
        message: `Delivery #${revisionNumber} submitted for "${existing.titleSnapshot}".`,
        entityType: 'contract',
        entityId: updatedContract._id,
        link: `/contracts/${updatedContract._id.toString()}`,
      },
      session
    );

    onCommit(() => {
      publishNotification(clientNotif);
      emitContractUpdate(updatedContract);
    });

    return {
      contract: serializeContract(updatedContract),
      delivery: serializeDelivery(delivery),
    };
  });
}

export async function listDeliveries(contractId, userId, { page, limit }) {
  await assertContractParticipant(contractId, userId);
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Delivery.find({ contractId }).sort({ revisionNumber: -1 }).skip(skip).limit(limit),
    Delivery.countDocuments({ contractId }),
  ]);
  return {
    data: items.map(serializeDelivery),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function listContractEvents(contractId, userId, { page, limit }) {
  await assertContractParticipant(contractId, userId);
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    ContractEvent.find({ contractId })
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit)
      .populate('actorId', 'name role'),
    ContractEvent.countDocuments({ contractId }),
  ]);
  return {
    data: items.map(serializeEvent),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function approveDelivery(contractId, clientId, { deliveryId }) {
  return runInTransaction(async (session, onCommit) => {
    const existing = await Contract.findById(contractId).session(session);
    if (!existing) throw notFound('Contract not found.');
    if (existing.clientId.toString() !== clientId.toString()) {
      throw forbidden('Only the project client can approve submitted work.');
    }

    const now = new Date();
    const updatedContract = await Contract.findOneAndUpdate(
      { _id: existing._id, clientId, status: 'SUBMITTED' },
      { $set: { status: 'COMPLETED', progress: 100, completedAt: now } },
      { new: true, session }
    );
    if (!updatedContract) {
      throw conflict('Contract has no pending submission awaiting approval.', 'INVALID_STATE_TRANSITION');
    }

    const latestDelivery = await Delivery.findOne({ contractId: existing._id })
      .sort({ revisionNumber: -1 })
      .session(session);

    if (!latestDelivery || latestDelivery._id.toString() !== deliveryId.toString()) {
      throw conflict('Only the latest pending delivery can be approved.', 'INVALID_DELIVERY_TARGET');
    }

    const updatedDelivery = await Delivery.findOneAndUpdate(
      { _id: deliveryId, contractId: existing._id, reviewStatus: 'PENDING' },
      { $set: { reviewStatus: 'APPROVED', reviewedAt: now } },
      { new: true, session }
    );
    if (!updatedDelivery) {
      throw conflict('This delivery has already been reviewed.', 'INVALID_STATE_TRANSITION');
    }

    const updatedJob = await Job.findOneAndUpdate(
      { _id: existing.jobId, status: 'UNDER_REVIEW' },
      { $set: { status: 'COMPLETED' }, $inc: { revision: 1 } },
      { new: true, session }
    );
    if (!updatedJob) {
      throw conflict('Associated project is not awaiting review.', 'INVALID_STATE_TRANSITION');
    }

    await ContractEvent.create(
      [
        {
          contractId: updatedContract._id,
          actorId: clientId,
          eventType: 'WORK_APPROVED',
          statusFrom: 'SUBMITTED',
          statusTo: 'COMPLETED',
          note: `Approved delivery #${updatedDelivery.revisionNumber}. Contract marked completed.`,
          progress: 100,
          timestamp: now,
        },
      ],
      { session }
    );

    const freelancerNotif = await createNotificationInSession(
      {
        recipientId: existing.freelancerId,
        type: 'WORK_APPROVED',
        message: `Your delivery for "${existing.titleSnapshot}" was approved!`,
        entityType: 'contract',
        entityId: updatedContract._id,
        link: `/contracts/${updatedContract._id.toString()}`,
      },
      session
    );

    onCommit(() => {
      publishNotification(freelancerNotif);
      emitContractUpdate(updatedContract);
    });

    return {
      contract: serializeContract(updatedContract),
      delivery: serializeDelivery(updatedDelivery),
    };
  });
}

export async function requestRevision(contractId, clientId, { deliveryId, reason }) {
  return runInTransaction(async (session, onCommit) => {
    const existing = await Contract.findById(contractId).session(session);
    if (!existing) throw notFound('Contract not found.');
    if (existing.clientId.toString() !== clientId.toString()) {
      throw forbidden('Only the project client can request a revision.');
    }

    const updatedContract = await Contract.findOneAndUpdate(
      { _id: existing._id, clientId, status: 'SUBMITTED' },
      { $set: { status: 'REVISION_REQUESTED', progress: 99 } },
      { new: true, session }
    );
    if (!updatedContract) {
      throw conflict('Contract has no pending submission to revise.', 'INVALID_STATE_TRANSITION');
    }

    const latestDelivery = await Delivery.findOne({ contractId: existing._id })
      .sort({ revisionNumber: -1 })
      .session(session);

    if (!latestDelivery || latestDelivery._id.toString() !== deliveryId.toString()) {
      throw conflict('Only the latest pending delivery can receive a revision request.', 'INVALID_DELIVERY_TARGET');
    }

    const now = new Date();
    const updatedDelivery = await Delivery.findOneAndUpdate(
      { _id: deliveryId, contractId: existing._id, reviewStatus: 'PENDING' },
      { $set: { reviewStatus: 'REVISION_REQUESTED', reviewNote: reason, reviewedAt: now } },
      { new: true, session }
    );
    if (!updatedDelivery) {
      throw conflict('This delivery has already been reviewed.', 'INVALID_STATE_TRANSITION');
    }

    const updatedJob = await Job.findOneAndUpdate(
      { _id: existing.jobId, status: 'UNDER_REVIEW' },
      { $set: { status: 'IN_PROGRESS' }, $inc: { revision: 1 } },
      { new: true, session }
    );
    if (!updatedJob) {
      throw conflict('Associated project is not awaiting review.', 'INVALID_STATE_TRANSITION');
    }

    await ContractEvent.create(
      [
        {
          contractId: updatedContract._id,
          actorId: clientId,
          eventType: 'REVISION_REQUESTED',
          statusFrom: 'SUBMITTED',
          statusTo: 'REVISION_REQUESTED',
          note: reason,
          progress: 99,
          timestamp: now,
        },
      ],
      { session }
    );

    const freelancerNotif = await createNotificationInSession(
      {
        recipientId: existing.freelancerId,
        type: 'REVISION_REQUESTED',
        message: `Revision requested on "${existing.titleSnapshot}".`,
        entityType: 'contract',
        entityId: updatedContract._id,
        link: `/contracts/${updatedContract._id.toString()}`,
      },
      session
    );

    onCommit(() => {
      publishNotification(freelancerNotif);
      emitContractUpdate(updatedContract);
    });

    return {
      contract: serializeContract(updatedContract),
      delivery: serializeDelivery(updatedDelivery),
    };
  });
}
