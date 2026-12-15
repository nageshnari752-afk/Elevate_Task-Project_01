import { runInTransaction } from '../config/db.js';
import { Bid, Contract, ContractEvent, Job } from '../models/index.js';
import { conflict, forbidden, notFound } from '../utils/errors.js';
import { emitToUser } from '../sockets/realtime.js';
import { createNotificationInSession, publishNotification } from './notificationService.js';

export function serializeBid(bidDoc, extras = {}) {
  const freelancer =
    bidDoc.freelancerId && typeof bidDoc.freelancerId === 'object' && bidDoc.freelancerId.name
      ? {
          id: bidDoc.freelancerId._id.toString(),
          name: bidDoc.freelancerId.name,
          location: bidDoc.freelancerId.location || '',
          bio: bidDoc.freelancerId.bio || '',
          skills: bidDoc.freelancerId.skills || [],
          experienceLevel: bidDoc.freelancerId.experienceLevel || '',
          portfolioLinks: bidDoc.freelancerId.portfolioLinks || [],
          displayHourlyRateMinor: bidDoc.freelancerId.displayHourlyRateMinor ?? null,
        }
      : undefined;

  const job =
    bidDoc.jobId && typeof bidDoc.jobId === 'object' && bidDoc.jobId.title
      ? {
          id: bidDoc.jobId._id.toString(),
          title: bidDoc.jobId.title,
          category: bidDoc.jobId.category,
          budgetMinMinor: bidDoc.jobId.budgetMinMinor,
          budgetMaxMinor: bidDoc.jobId.budgetMaxMinor,
          durationDays: bidDoc.jobId.durationDays,
          status: bidDoc.jobId.status,
        }
      : undefined;

  return {
    id: bidDoc._id.toString(),
    jobId: job ? job.id : bidDoc.jobId.toString(),
    ...(job ? { job } : {}),
    freelancerId: freelancer ? freelancer.id : bidDoc.freelancerId.toString(),
    ...(freelancer ? { freelancer } : {}),
    proposal: bidDoc.proposal,
    amountMinor: bidDoc.amountMinor,
    deliveryDays: bidDoc.deliveryDays,
    status: bidDoc.status,
    createdAt: bidDoc.createdAt,
    updatedAt: bidDoc.updatedAt,
    ...extras,
  };
}

export async function createBid(jobId, freelancerUser, { proposal, amountMinor, deliveryDays }) {
  return runInTransaction(async (session, onCommit) => {
    const job = await Job.findOneAndUpdate(
      { _id: jobId, status: 'OPEN' },
      { $inc: { revision: 1 } },
      { new: true, session }
    );

    if (!job) {
      const existingJob = await Job.findById(jobId).select('status').session(session);
      if (!existingJob) {
        throw notFound('Project not found.');
      }
      throw conflict('This project is no longer open for bidding.', 'INVALID_STATE_TRANSITION');
    }

    const existingBid = await Bid.findOne({
      jobId: job._id,
      freelancerId: freelancerUser._id,
    }).session(session);

    if (existingBid) {
      throw conflict('You have already submitted a proposal for this project.', 'DUPLICATE_BID');
    }

    const [createdBid] = await Bid.create(
      [
        {
          jobId: job._id,
          freelancerId: freelancerUser._id,
          proposal,
          amountMinor,
          deliveryDays,
          status: 'PENDING',
        },
      ],
      { session }
    );

    const notif = await createNotificationInSession(
      {
        recipientId: job.clientId,
        type: 'BID_RECEIVED',
        message: `${freelancerUser.name} submitted a proposal on "${job.title}".`,
        entityType: 'job',
        entityId: job._id,
        link: `/client/jobs/${job._id.toString()}/bids`,
      },
      session
    );

    onCommit(() => publishNotification(notif));

    return serializeBid(createdBid, {
      outsideBudgetRange: amountMinor < job.budgetMinMinor || amountMinor > job.budgetMaxMinor,
    });
  });
}

export async function listJobBids(jobId, clientId, { status, page, limit }) {
  const job = await Job.findById(jobId).select('clientId title status budgetMinMinor budgetMaxMinor');
  if (!job) {
    throw notFound('Project not found.');
  }
  if (job.clientId.toString() !== clientId.toString()) {
    throw forbidden('You can only view proposals for your own projects.');
  }

  const filter = { jobId: job._id };
  if (status) {
    filter.status = status;
  }

  const skip = (page - 1) * limit;
  const [bids, total] = await Promise.all([
    Bid.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate(
        'freelancerId',
        'name location bio skills experienceLevel portfolioLinks displayHourlyRateMinor'
      ),
    Bid.countDocuments(filter),
  ]);

  return {
    data: bids.map((b) => serializeBid(b)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function listFreelancerBids(freelancerId, { status, page, limit }) {
  const filter = { freelancerId };
  if (status) {
    filter.status = status;
  }

  const skip = (page - 1) * limit;
  const [bids, total] = await Promise.all([
    Bid.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('jobId', 'title category budgetMinMinor budgetMaxMinor durationDays status'),
    Bid.countDocuments(filter),
  ]);

  const bidIds = bids.map((b) => b._id);
  const contracts = await Contract.find({ bidId: { $in: bidIds } }).select('_id bidId status');
  const contractByBid = new Map();
  for (const c of contracts) {
    contractByBid.set(c.bidId.toString(), { id: c._id.toString(), status: c.status });
  }

  return {
    data: bids.map((b) =>
      serializeBid(b, {
        contract: contractByBid.get(b._id.toString()) || null,
      })
    ),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function updateBid(bidId, freelancerId, updates) {
  return runInTransaction(async (session) => {
    const existing = await Bid.findById(bidId).session(session);
    if (!existing) {
      throw notFound('Bid not found.');
    }
    if (existing.freelancerId.toString() !== freelancerId.toString()) {
      throw forbidden('You can only edit your own bids.');
    }
    if (existing.status !== 'PENDING') {
      throw conflict('Only pending bids can be edited.', 'INVALID_STATE_TRANSITION');
    }

    const openJob = await Job.findOneAndUpdate(
      { _id: existing.jobId, status: 'OPEN' },
      { $inc: { revision: 1 } },
      { new: true, session }
    );
    if (!openJob) {
      throw conflict('Cannot edit bid while project is reserved or closed.', 'INVALID_STATE_TRANSITION');
    }

    const updated = await Bid.findOneAndUpdate(
      { _id: existing._id, freelancerId, status: 'PENDING' },
      { $set: updates },
      { new: true, runValidators: true, session }
    );
    if (!updated) {
      throw conflict('Bid state changed concurrently.', 'CONCURRENT_UPDATE');
    }

    return serializeBid(updated);
  });
}

export async function withdrawBid(bidId, freelancerId) {
  return runInTransaction(async (session) => {
    const existing = await Bid.findById(bidId).session(session);
    if (!existing) {
      throw notFound('Bid not found.');
    }
    if (existing.freelancerId.toString() !== freelancerId.toString()) {
      throw forbidden('You can only withdraw your own bids.');
    }
    if (existing.status !== 'PENDING') {
      throw conflict('Only pending bids can be withdrawn.', 'INVALID_STATE_TRANSITION');
    }

    const openJob = await Job.findOneAndUpdate(
      { _id: existing.jobId, status: 'OPEN' },
      { $inc: { revision: 1 } },
      { new: true, session }
    );
    if (!openJob) {
      throw conflict('Cannot withdraw bid while project has a pending offer or is closed.', 'INVALID_STATE_TRANSITION');
    }

    const updated = await Bid.findOneAndUpdate(
      { _id: existing._id, freelancerId, status: 'PENDING' },
      { $set: { status: 'WITHDRAWN' } },
      { new: true, session }
    );
    if (!updated) {
      throw conflict('Bid state changed concurrently.', 'CONCURRENT_UPDATE');
    }

    return serializeBid(updated);
  });
}

export async function rejectBid(bidId, clientId) {
  return runInTransaction(async (session, onCommit) => {
    const existingBid = await Bid.findById(bidId).session(session);
    if (!existingBid) {
      throw notFound('Bid not found.');
    }

    const job = await Job.findById(existingBid.jobId).session(session);
    if (!job) {
      throw notFound('Project not found.');
    }
    if (job.clientId.toString() !== clientId.toString()) {
      throw forbidden('You can only reject bids on your own projects.');
    }

    const openJob = await Job.findOneAndUpdate(
      { _id: job._id, clientId, status: 'OPEN' },
      { $inc: { revision: 1 } },
      { new: true, session }
    );
    if (!openJob) {
      throw conflict('Cannot reject bids while an offer is outstanding or the project is closed.', 'INVALID_STATE_TRANSITION');
    }

    const updatedBid = await Bid.findOneAndUpdate(
      { _id: existingBid._id, jobId: job._id, status: 'PENDING' },
      { $set: { status: 'REJECTED' } },
      { new: true, session }
    );
    if (!updatedBid) {
      throw conflict('Only pending bids can be rejected.', 'INVALID_STATE_TRANSITION');
    }

    const notif = await createNotificationInSession(
      {
        recipientId: existingBid.freelancerId,
        type: 'BID_REJECTED',
        message: `Your proposal for "${job.title}" was declined by the client.`,
        entityType: 'job',
        entityId: job._id,
        link: '/freelancer/bids',
      },
      session
    );

    onCommit(() => publishNotification(notif));

    return serializeBid(updatedBid);
  });
}

export async function selectBid(bidId, clientId) {
  return runInTransaction(async (session, onCommit) => {
    const existingBid = await Bid.findById(bidId).session(session);
    if (!existingBid) {
      throw notFound('Bid not found.');
    }

    const existingJob = await Job.findById(existingBid.jobId).session(session);
    if (!existingJob) {
      throw notFound('Project not found.');
    }
    if (existingJob.clientId.toString() !== clientId.toString()) {
      throw forbidden('You can only select a bid for your own project.');
    }

    const reservedJob = await Job.findOneAndUpdate(
      { _id: existingJob._id, clientId, status: 'OPEN' },
      { $set: { status: 'OFFERED' }, $inc: { revision: 1 } },
      { new: true, session }
    );

    if (!reservedJob) {
      throw conflict(
        'This project already has an active offer or is no longer open.',
        'INVALID_STATE_TRANSITION'
      );
    }

    const offeredBid = await Bid.findOneAndUpdate(
      { _id: existingBid._id, jobId: existingJob._id, status: 'PENDING' },
      { $set: { status: 'OFFERED' } },
      { new: true, session }
    );

    if (!offeredBid) {
      throw conflict('Only a pending bid can be selected.', 'INVALID_STATE_TRANSITION');
    }

    const now = new Date();
    const [contract] = await Contract.create(
      [
        {
          jobId: existingJob._id,
          bidId: existingBid._id,
          clientId,
          freelancerId: existingBid.freelancerId,
          titleSnapshot: existingJob.title,
          scopeSnapshot: existingJob.description,
          amountMinor: existingBid.amountMinor,
          currency: 'INR',
          deliveryDays: existingBid.deliveryDays,
          status: 'OFFERED',
          isCurrent: true,
          progress: 0,
          clientSelectedAt: now,
        },
      ],
      { session }
    );

    await ContractEvent.create(
      [
        {
          contractId: contract._id,
          actorId: clientId,
          eventType: 'CONTRACT_OFFERED',
          statusFrom: null,
          statusTo: 'OFFERED',
          note: 'Client selected proposal and sent a contract offer.',
          progress: 0,
          timestamp: now,
        },
      ],
      { session }
    );

    const notif = await createNotificationInSession(
      {
        recipientId: existingBid.freelancerId,
        type: 'CONTRACT_OFFERED',
        message: `You received a contract offer for "${existingJob.title}".`,
        entityType: 'contract',
        entityId: contract._id,
        link: `/contracts/${contract._id.toString()}`,
      },
      session
    );

    onCommit(() => {
      publishNotification(notif);
      emitToUser(existingBid.freelancerId, 'contract:updated', {
        contractId: contract._id.toString(),
        status: contract.status,
      });
      emitToUser(clientId, 'contract:updated', {
        contractId: contract._id.toString(),
        status: contract.status,
      });
    });

    return {
      bid: serializeBid(offeredBid),
      contract: {
        id: contract._id.toString(),
        jobId: contract.jobId.toString(),
        bidId: contract.bidId.toString(),
        clientId: contract.clientId.toString(),
        freelancerId: contract.freelancerId.toString(),
        titleSnapshot: contract.titleSnapshot,
        scopeSnapshot: contract.scopeSnapshot,
        amountMinor: contract.amountMinor,
        currency: contract.currency,
        deliveryDays: contract.deliveryDays,
        status: contract.status,
        isCurrent: contract.isCurrent,
        progress: contract.progress,
        clientSelectedAt: contract.clientSelectedAt,
        createdAt: contract.createdAt,
      },
    };
  });
}
