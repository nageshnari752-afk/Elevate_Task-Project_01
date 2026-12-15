import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireCsrf } from '../middleware/auth.js';
import { objectIdSchema, validateParams, validateQuery } from '../middleware/validate.js';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService.js';
import { notificationsQuerySchema } from '../validators/contractValidators.js';

const router = Router();

router.get('/', authenticate(), validateQuery(notificationsQuerySchema), async (req, res, next) => {
  try {
    const result = await listNotifications({
      userId: req.auth.user._id,
      ...req.validatedQuery,
    });
    res.status(200).json({
      success: true,
      data: result.data,
      unreadCount: result.unreadCount,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/read-all', authenticate(), requireCsrf, async (req, res, next) => {
  try {
    const result = await markAllNotificationsRead({ userId: req.auth.user._id });
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:id/read',
  authenticate(),
  requireCsrf,
  validateParams(z.object({ id: objectIdSchema })),
  async (req, res, next) => {
    try {
      const updated = await markNotificationRead({
        notificationId: req.validatedParams.id,
        userId: req.auth.user._id,
      });
      res.status(200).json({
        success: true,
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
