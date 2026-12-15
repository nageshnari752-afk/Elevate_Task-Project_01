import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireCsrf, requireRole } from '../middleware/auth.js';
import { objectIdSchema, validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import {
  acceptContract,
  approveDelivery,
  declineContract,
  getContractDetail,
  listContractEvents,
  listContracts,
  listDeliveries,
  requestRevision,
  revokeContract,
  submitDelivery,
  updateProgress,
} from '../services/contractService.js';
import { listMessages, sendMessage } from '../services/messageService.js';
import {
  approveDeliverySchema,
  createDeliverySchema,
  createMessageSchema,
  listContractsQuerySchema,
  messagesQuerySchema,
  requestRevisionSchema,
  updateProgressSchema,
} from '../validators/contractValidators.js';

const router = Router();
const contractParamSchema = z.object({ contractId: objectIdSchema });
const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(500).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

router.get('/', authenticate(), validateQuery(listContractsQuerySchema), async (req, res, next) => {
  try {
    const result = await listContracts(req.auth.user._id, req.validatedQuery);
    res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/:contractId',
  authenticate(),
  validateParams(contractParamSchema),
  async (req, res, next) => {
    try {
      const detail = await getContractDetail(req.validatedParams.contractId, req.auth.user._id);
      res.status(200).json({
        success: true,
        data: detail,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:contractId/accept',
  authenticate(),
  requireRole('freelancer'),
  requireCsrf,
  validateParams(contractParamSchema),
  async (req, res, next) => {
    try {
      const contract = await acceptContract(req.validatedParams.contractId, req.auth.user._id);
      res.status(200).json({
        success: true,
        data: contract,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:contractId/decline',
  authenticate(),
  requireRole('freelancer'),
  requireCsrf,
  validateParams(contractParamSchema),
  async (req, res, next) => {
    try {
      const contract = await declineContract(req.validatedParams.contractId, req.auth.user._id);
      res.status(200).json({
        success: true,
        data: contract,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:contractId/revoke',
  authenticate(),
  requireRole('client'),
  requireCsrf,
  validateParams(contractParamSchema),
  async (req, res, next) => {
    try {
      const contract = await revokeContract(req.validatedParams.contractId, req.auth.user._id);
      res.status(200).json({
        success: true,
        data: contract,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:contractId/progress',
  authenticate(),
  requireRole('freelancer'),
  requireCsrf,
  validateParams(contractParamSchema),
  validateBody(updateProgressSchema),
  async (req, res, next) => {
    try {
      const contract = await updateProgress(
        req.validatedParams.contractId,
        req.auth.user._id,
        req.body
      );
      res.status(200).json({
        success: true,
        data: contract,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:contractId/deliveries',
  authenticate(),
  requireRole('freelancer'),
  requireCsrf,
  validateParams(contractParamSchema),
  validateBody(createDeliverySchema),
  async (req, res, next) => {
    try {
      const result = await submitDelivery(
        req.validatedParams.contractId,
        req.auth.user._id,
        req.body
      );
      res.status(201).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:contractId/deliveries',
  authenticate(),
  validateParams(contractParamSchema),
  validateQuery(paginationSchema),
  async (req, res, next) => {
    try {
      const result = await listDeliveries(
        req.validatedParams.contractId,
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

router.get(
  '/:contractId/events',
  authenticate(),
  validateParams(contractParamSchema),
  validateQuery(paginationSchema),
  async (req, res, next) => {
    try {
      const result = await listContractEvents(
        req.validatedParams.contractId,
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

router.post(
  '/:contractId/approve',
  authenticate(),
  requireRole('client'),
  requireCsrf,
  validateParams(contractParamSchema),
  validateBody(approveDeliverySchema),
  async (req, res, next) => {
    try {
      const result = await approveDelivery(
        req.validatedParams.contractId,
        req.auth.user._id,
        req.body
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

router.post(
  '/:contractId/revision',
  authenticate(),
  requireRole('client'),
  requireCsrf,
  validateParams(contractParamSchema),
  validateBody(requestRevisionSchema),
  async (req, res, next) => {
    try {
      const result = await requestRevision(
        req.validatedParams.contractId,
        req.auth.user._id,
        req.body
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
  '/:contractId/messages',
  authenticate(),
  validateParams(contractParamSchema),
  validateQuery(messagesQuerySchema),
  async (req, res, next) => {
    try {
      const result = await listMessages(
        req.validatedParams.contractId,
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

router.post(
  '/:contractId/messages',
  authenticate(),
  requireCsrf,
  validateParams(contractParamSchema),
  validateBody(createMessageSchema),
  async (req, res, next) => {
    try {
      const message = await sendMessage(
        req.validatedParams.contractId,
        req.auth.user,
        req.body
      );
      res.status(201).json({
        success: true,
        data: message,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
