import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireCsrf, requireRole } from '../middleware/auth.js';
import { objectIdSchema, validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import { createBid, listJobBids } from '../services/bidService.js';
import {
  cancelJob,
  createJob,
  getJobDetail,
  listPublicJobs,
  updateJob,
} from '../services/jobService.js';
import { createBidSchema, listBidsQuerySchema } from '../validators/bidValidators.js';
import {
  createJobSchema,
  listJobsQuerySchema,
  updateJobSchema,
} from '../validators/jobValidators.js';

const router = Router();
const jobParamSchema = z.object({ jobId: objectIdSchema });

router.get('/', validateQuery(listJobsQuerySchema), async (req, res, next) => {
  try {
    const result = await listPublicJobs(req.validatedQuery);
    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authenticate(),
  requireRole('client'),
  requireCsrf,
  validateBody(createJobSchema),
  async (req, res, next) => {
    try {
      const job = await createJob(req.auth.user, req.body);
      res.status(201).json({
        success: true,
        data: job,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:jobId',
  authenticate({ optional: true }),
  validateParams(jobParamSchema),
  async (req, res, next) => {
    try {
      const job = await getJobDetail(req.validatedParams.jobId, req.auth?.user || null);
      res.status(200).json({
        success: true,
        data: job,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:jobId',
  authenticate(),
  requireRole('client'),
  requireCsrf,
  validateParams(jobParamSchema),
  validateBody(updateJobSchema),
  async (req, res, next) => {
    try {
      const updated = await updateJob(req.validatedParams.jobId, req.auth.user._id, req.body);
      res.status(200).json({
        success: true,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:jobId/cancel',
  authenticate(),
  requireRole('client'),
  requireCsrf,
  validateParams(jobParamSchema),
  async (req, res, next) => {
    try {
      const cancelled = await cancelJob(req.validatedParams.jobId, req.auth.user._id);
      res.status(200).json({
        success: true,
        data: cancelled,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:jobId/bids',
  authenticate(),
  requireRole('freelancer'),
  requireCsrf,
  validateParams(jobParamSchema),
  validateBody(createBidSchema),
  async (req, res, next) => {
    try {
      const bid = await createBid(req.validatedParams.jobId, req.auth.user, req.body);
      res.status(201).json({
        success: true,
        data: bid,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:jobId/bids',
  authenticate(),
  requireRole('client'),
  validateParams(jobParamSchema),
  validateQuery(listBidsQuerySchema),
  async (req, res, next) => {
    try {
      const result = await listJobBids(
        req.validatedParams.jobId,
        req.auth.user._id,
        req.validatedQuery
      );
      res.status(200).json({
        success: true,
        data: result.data,
        pagination: result.pagination,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
