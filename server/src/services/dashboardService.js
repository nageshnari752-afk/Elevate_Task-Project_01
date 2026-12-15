import { loadEnv } from '../config/env.js';
import { Bid, Contract, Job, Notification, Payment } from '../models/index.js';
import { serializeNotification } from './notificationService.js';

export async function getDashboardSummary(user) {
  const env = loadEnv();
  const userId = user._id;

  const [unreadNotifications, recentNotifications] = await Promise.all([
    Notification.countDocuments({ recipientId: userId, readAt: null }),
    Notification.find({ recipientId: userId }).sort({ createdAt: -1 }).limit(5),
  ]);

  if (user.role === 'client') {
    const [
      openJobsCount,
      activeContractsCount,
      completedJobsCount,
      recentJobs,
      pendingBidsAgg,
      recentContracts,
    ] = await Promise.all([
      Job.countDocuments({ clientId: userId, status: 'OPEN' }),
      Contract.countDocuments({
        clientId: userId,
        status: { $in: ['OFFERED', 'ACTIVE', 'SUBMITTED', 'REVISION_REQUESTED'] },
      }),
      Job.countDocuments({ clientId: userId, status: 'COMPLETED' }),
      Job.find({ clientId: userId }).sort({ createdAt: -1 }).limit(5),
      Job.aggregate([
        { $match: { clientId: userId, status: { $in: ['OPEN', 'OFFERED'] } } },
        {
          $lookup: {
            from: 'bids',
            localField: '_id',
            foreignField: 'jobId',
            as: 'bids',
          },
        },
        { $unwind: '$bids' },
        { $match: { 'bids.status': 'PENDING' } },
        { $count: 'total' },
      ]),
      Contract.find({ clientId: userId })
        .sort({ updatedAt: -1 })
        .limit(5)
        .populate('freelancerId', 'name'),
    ]);

    const pendingBidsCount = pendingBidsAgg[0]?.total || 0;

    return {
      role: 'client',
      paymentsMode: env.PAYMENTS_MODE,
      kpis: {
        openJobsCount,
        pendingBidsCount,
        activeContractsCount,
        completedJobsCount,
      },
      recentJobs: recentJobs.map((j) => ({
        id: j._id.toString(),
        title: j.title,
        category: j.category,
        status: j.status,
        budgetMinMinor: j.budgetMinMinor,
        budgetMaxMinor: j.budgetMaxMinor,
        createdAt: j.createdAt,
      })),
      recentContracts: recentContracts.map((c) => ({
        id: c._id.toString(),
        titleSnapshot: c.titleSnapshot,
        status: c.status,
        progress: c.progress,
        amountMinor: c.amountMinor,
        freelancerName: c.freelancerId?.name || 'Freelancer',
        updatedAt: c.updatedAt,
      })),
      unreadNotifications,
      recentNotifications: recentNotifications.map(serializeNotification),
    };
  }

  // Freelancer dashboard summary
  const [
    pendingBidsCount,
    activeContractsCount,
    completedContractsCount,
    completedValueAgg,
    completedContractIds,
    recentBids,
    recentContracts,
  ] = await Promise.all([
    Bid.countDocuments({ freelancerId: userId, status: { $in: ['PENDING', 'OFFERED'] } }),
    Contract.countDocuments({
      freelancerId: userId,
      status: { $in: ['OFFERED', 'ACTIVE', 'SUBMITTED', 'REVISION_REQUESTED'] },
    }),
    Contract.countDocuments({ freelancerId: userId, status: 'COMPLETED' }),
    Contract.aggregate([
      { $match: { freelancerId: userId, status: 'COMPLETED' } },
      { $group: { _id: null, totalMinor: { $sum: '$amountMinor' } } },
    ]),
    Contract.find({ freelancerId: userId, status: 'COMPLETED' }).distinct('_id'),
    Bid.find({ freelancerId: userId })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('jobId', 'title status budgetMinMinor budgetMaxMinor'),
    Contract.find({ freelancerId: userId })
      .sort({ updatedAt: -1 })
      .limit(5)
      .populate('clientId', 'name'),
  ]);

  let verifiedTestPaidMinor = 0;
  if (env.PAYMENTS_MODE === 'stripe_test' && completedContractIds.length > 0) {
    const paidAgg = await Payment.aggregate([
      { $match: { contractId: { $in: completedContractIds }, status: 'PAID' } },
      { $group: { _id: null, totalMinor: { $sum: '$amountMinor' } } },
    ]);
    verifiedTestPaidMinor = paidAgg[0]?.totalMinor || 0;
  }

  return {
    role: 'freelancer',
    paymentsMode: env.PAYMENTS_MODE,
    kpis: {
      pendingBidsCount,
      activeContractsCount,
      completedContractsCount,
      completedContractValueMinor: completedValueAgg[0]?.totalMinor || 0,
      verifiedTestPaidMinor,
    },
    recentBids: recentBids.map((b) => ({
      id: b._id.toString(),
      jobId: b.jobId?._id?.toString() || b.jobId?.toString(),
      jobTitle: b.jobId?.title || 'Project',
      jobStatus: b.jobId?.status || 'UNKNOWN',
      amountMinor: b.amountMinor,
      deliveryDays: b.deliveryDays,
      status: b.status,
      createdAt: b.createdAt,
    })),
    recentContracts: recentContracts.map((c) => ({
      id: c._id.toString(),
      titleSnapshot: c.titleSnapshot,
      status: c.status,
      progress: c.progress,
      amountMinor: c.amountMinor,
      clientName: c.clientId?.name || 'Client',
      updatedAt: c.updatedAt,
    })),
    unreadNotifications,
    recentNotifications: recentNotifications.map(serializeNotification),
  };
}
