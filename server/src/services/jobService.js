import { runInTransaction } from '../config/db.js';
import { Bid, Contract, Job, User } from '../models/index.js';
import { conflict, forbidden, notFound } from '../utils/errors.js';
import { createNotificationInSession, publishNotification } from './notificationService.js';

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function serializeJob(jobDoc, extras = {}) {
  const client =
    jobDoc.clientId && typeof jobDoc.clientId === 'object' && jobDoc.clientId.name
      ? {
          id: jobDoc.clientId._id.toString(),
          name: jobDoc.clientId.name,
          location: jobDoc.clientId.location || '',
          createdAt: jobDoc.clientId.createdAt,
        }
      : undefined;

  return {
    id: jobDoc._id.toString(),
    clientId: client ? client.id : jobDoc.clientId.toString(),
    ...(client ? { client } : {}),
    title: jobDoc.title,
    description: jobDoc.description,
    category: jobDoc.category,
    skills: jobDoc.skills,
    budgetMinMinor: jobDoc.budgetMinMinor,
    budgetMaxMinor: jobDoc.budgetMaxMinor,
    currency: jobDoc.currency,
    durationDays: jobDoc.durationDays,
    experienceLevel: jobDoc.experienceLevel,
    status: jobDoc.status,
    revision: jobDoc.revision,
    createdAt: jobDoc.createdAt,
    updatedAt: jobDoc.updatedAt,
    ...extras,
  };
}

async function getBidCountsMap(jobIds) {
  if (!jobIds.length) return new Map();
  const rows = await Bid.aggregate([
    { $match: { jobId: { $in: jobIds }, status: { $ne: 'WITHDRAWN' } } },
    { $group: { _id: '$jobId', count: { $sum: 1 } } },
  ]);
  const map = new Map();
  for (const row of rows) {
    map.set(row._id.toString(), row.count);
  }
  return map;
}

export async function createJob(clientUser, input) {
  const skills = Array.from(new Set(input.skills.map((s) => s.trim()).filter(Boolean)));
  const job = await Job.create({
    clientId: clientUser._id,
    title: input.title,
    description: input.description,
    category: input.category,
    skills,
    budgetMinMinor: input.budgetMinMinor,
    budgetMaxMinor: input.budgetMaxMinor,
    durationDays: input.durationDays,
    experienceLevel: input.experienceLevel,
    status: 'OPEN',
    revision: 0,
  });

  return serializeJob(job, {
    bidCount: 0,
    client: {
      id: clientUser._id.toString(),
      name: clientUser.name,
      location: clientUser.location || '',
      createdAt: clientUser.createdAt,
    },
  });
}

export async function listPublicJobs({
  q,
  category,
  minBudgetMinor,
  maxBudgetMinor,
  experienceLevel,
  sort,
  page,
  limit,
}) {
  const filter = { status: 'OPEN' };

  if (category) {
    filter.category = category;
  }
  if (experienceLevel) {
    filter.experienceLevel = experienceLevel;
  }
  if (minBudgetMinor !== undefined) {
    filter.budgetMaxMinor = { $gte: minBudgetMinor };
  }
  if (maxBudgetMinor !== undefined) {
    filter.budgetMinMinor = { $lte: maxBudgetMinor };
  }
  if (q) {
    const regex = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { skills: regex }];
  }

  let sortObj = { createdAt: -1 };
  if (sort === 'budget_asc') {
    sortObj = { budgetMinMinor: 1, createdAt: -1 };
  } else if (sort === 'budget_desc') {
    sortObj = { budgetMaxMinor: -1, createdAt: -1 };
  }

  const skip = (page - 1) * limit;
  const [jobs, total] = await Promise.all([
    Job.find(filter)
      .sort(sortObj)
      .skip(skip)
      .limit(limit)
      .populate('clientId', 'name location createdAt'),
    Job.countDocuments(filter),
  ]);

  const bidCounts = await getBidCountsMap(jobs.map((j) => j._id));

  return {
    data: jobs.map((job) =>
      serializeJob(job, { bidCount: bidCounts.get(job._id.toString()) || 0 })
    ),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function listClientJobs(clientId, { status, page, limit }) {
  const filter = { clientId };
  if (status) {
    filter.status = status;
  }

  const skip = (page - 1) * limit;
  const [jobs, total] = await Promise.all([
    Job.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Job.countDocuments(filter),
  ]);

  const jobIds = jobs.map((j) => j._id);
  const [bidCounts, currentContracts] = await Promise.all([
    getBidCountsMap(jobIds),
    Contract.find({ jobId: { $in: jobIds }, isCurrent: true }).select('_id jobId status'),
  ]);

  const contractByJob = new Map();
  for (const c of currentContracts) {
    contractByJob.set(c.jobId.toString(), { id: c._id.toString(), status: c.status });
  }

  return {
    data: jobs.map((job) =>
      serializeJob(job, {
        bidCount: bidCounts.get(job._id.toString()) || 0,
        currentContract: contractByJob.get(job._id.toString()) || null,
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

export async function getJobDetail(jobId, authUser) {
  const job = await Job.findById(jobId).populate('clientId', 'name location createdAt');
  if (!job) {
    throw notFound('Project not found.');
  }

  const clientIdStr = job.clientId._id.toString();
  const isOwner = Boolean(authUser && clientIdStr === authUser._id.toString());

  let myBid = null;
  if (authUser?.role === 'freelancer') {
    myBid = await Bid.findOne({ jobId: job._id, freelancerId: authUser._id });
  }

  if (job.status !== 'OPEN' && !isOwner && !myBid) {
    throw notFound('Project not found.');
  }

  const [bidCount, currentContract] = await Promise.all([
    Bid.countDocuments({ jobId: job._id, status: { $ne: 'WITHDRAWN' } }),
    isOwner || myBid
      ? Contract.findOne({ jobId: job._id, isCurrent: true }).select('_id status freelancerId')
      : null,
  ]);

  const extras = {
    bidCount,
    isOwner,
  };

  if (myBid) {
    extras.myBid = {
      id: myBid._id.toString(),
      proposal: myBid.proposal,
      amountMinor: myBid.amountMinor,
      deliveryDays: myBid.deliveryDays,
      status: myBid.status,
      createdAt: myBid.createdAt,
      updatedAt: myBid.updatedAt,
    };
  }

  if (
    currentContract &&
    (isOwner ||
      (authUser && currentContract.freelancerId.toString() === authUser._id.toString()))
  ) {
    extras.currentContract = {
      id: currentContract._id.toString(),
      status: currentContract.status,
    };
  }

  return serializeJob(job, extras);
}

export async function updateJob(jobId, clientId, updates) {
  return runInTransaction(async (session) => {
    const existing = await Job.findById(jobId).session(session);
    if (!existing) {
      throw notFound('Project not found.');
    }
    if (existing.clientId.toString() !== clientId.toString()) {
      throw forbidden('You can only edit your own projects.');
    }
    if (existing.status !== 'OPEN') {
      throw conflict('Only open projects can be edited.', 'INVALID_STATE_TRANSITION');
    }

    const activeBids = await Bid.countDocuments({
      jobId: existing._id,
      status: { $in: ['PENDING', 'OFFERED'] },
    }).session(session);

    if (activeBids > 0) {
      throw conflict(
        'Project scope, budget, duration, and skills cannot be edited after active bids have been submitted.',
        'MATERIAL_EDIT_LOCKED'
      );
    }

    const nextMin = updates.budgetMinMinor ?? existing.budgetMinMinor;
    const nextMax = updates.budgetMaxMinor ?? existing.budgetMaxMinor;
    if (nextMax < nextMin) {
      throw conflict('Maximum budget must be greater than or equal to minimum budget.', 'INVALID_BUDGET');
    }

    const patch = { ...updates };
    if (patch.skills) {
      patch.skills = Array.from(new Set(patch.skills.map((s) => s.trim()).filter(Boolean)));
    }

    const updated = await Job.findOneAndUpdate(
      { _id: existing._id, clientId, status: 'OPEN', revision: existing.revision },
      { $set: patch, $inc: { revision: 1 } },
      { new: true, runValidators: true, session }
    );

    if (!updated) {
      throw conflict('Project state changed concurrently. Please refresh and try again.', 'CONCURRENT_UPDATE');
    }

    const clientUser = await User.findById(clientId).select('name location createdAt').session(session);
    return serializeJob(updated, {
      bidCount: 0,
      client: clientUser
        ? {
            id: clientUser._id.toString(),
            name: clientUser.name,
            location: clientUser.location || '',
            createdAt: clientUser.createdAt,
          }
        : undefined,
    });
  });
}

export async function cancelJob(jobId, clientId) {
  return runInTransaction(async (session, onCommit) => {
    const existing = await Job.findById(jobId).session(session);
    if (!existing) {
      throw notFound('Project not found.');
    }
    if (existing.clientId.toString() !== clientId.toString()) {
      throw forbidden('You can only cancel your own projects.');
    }
    if (existing.status !== 'OPEN') {
      throw conflict('Only open projects without an active offer can be cancelled.', 'INVALID_STATE_TRANSITION');
    }

    const updated = await Job.findOneAndUpdate(
      { _id: existing._id, clientId, status: 'OPEN', revision: existing.revision },
      { $set: { status: 'CANCELLED' }, $inc: { revision: 1 } },
      { new: true, session }
    );

    if (!updated) {
      throw conflict('Project state changed concurrently. Please refresh and try again.', 'CONCURRENT_UPDATE');
    }

    const pendingBids = await Bid.find({ jobId: existing._id, status: 'PENDING' }).session(session);
    if (pendingBids.length > 0) {
      await Bid.updateMany(
        { jobId: existing._id, status: 'PENDING' },
        { $set: { status: 'REJECTED' } },
        { session }
      );

      for (const bid of pendingBids) {
        const notif = await createNotificationInSession(
          {
            recipientId: bid.freelancerId,
            type: 'JOB_CANCELLED',
            message: `Project "${existing.title}" was cancelled by the client.`,
            entityType: 'job',
            entityId: existing._id,
            link: `/jobs/${existing._id.toString()}`,
          },
          session
        );
        onCommit(() => publishNotification(notif));
      }
    }

    return serializeJob(updated);
  });
}
