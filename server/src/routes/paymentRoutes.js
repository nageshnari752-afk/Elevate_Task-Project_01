import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireCsrf, requireRole } from '../middleware/auth.js';
import { objectIdSchema, validateParams } from '../middleware/validate.js';
import { createOrReuseCheckoutSession, getContractPayment } from '../services/paymentService.js';

const router = Router();
const contractParamSchema = z.object({ contractId: objectIdSchema });

router.post(
  '/:contractId/checkout',
  authenticate(),
  requireRole('client'),
  requireCsrf,
  validateParams(contractParamSchema),
  async (req, res, next) => {
    try {
      const result = await createOrReuseCheckoutSession(
        req.validatedParams.contractId,
        req.auth.user._id
      );
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:contractId',
  authenticate(),
  validateParams(contractParamSchema),
  async (req, res, next) => {
    try {
      const result = await getContractPayment(req.validatedParams.contractId, req.auth.user._id);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
