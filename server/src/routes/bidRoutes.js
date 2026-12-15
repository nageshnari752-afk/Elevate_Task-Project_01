import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireCsrf, requireRole } from '../middleware/auth.js';
import { objectIdSchema, validateBody, validateParams } from '../middleware/validate.js';
import { rejectBid, selectBid, updateBid, withdrawBid } from '../services/bidService.js';
import { updateBidSchema } from '../validators/bidValidators.js';

const router = Router();
const bidParamSchema = z.object({ bidId: objectIdSchema });

router.patch(
  '/:bidId',
  authenticate(),
  requireRole('freelancer'),
  requireCsrf,
  validateParams(bidParamSchema),
  validateBody(updateBidSchema),
  async (req, res, next) => {
    try {
      const updated = await updateBid(req.validatedParams.bidId, req.auth.user._id, req.body);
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
  '/:bidId/withdraw',
  authenticate(),
  requireRole('freelancer'),
  requireCsrf,
  validateParams(bidParamSchema),
  async (req, res, next) => {
    try {
      const updated = await withdrawBid(req.validatedParams.bidId, req.auth.user._id);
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
  '/:bidId/reject',
  authenticate(),
  requireRole('client'),
  requireCsrf,
  validateParams(bidParamSchema),
  async (req, res, next) => {
    try {
      const updated = await rejectBid(req.validatedParams.bidId, req.auth.user._id);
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
  '/:bidId/select',
  authenticate(),
  requireRole('client'),
  requireCsrf,
  validateParams(bidParamSchema),
  async (req, res, next) => {
    try {
      const result = await selectBid(req.validatedParams.bidId, req.auth.user._id);
      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
