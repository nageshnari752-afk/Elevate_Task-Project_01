import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireCsrf } from '../middleware/auth.js';
import { objectIdSchema, validateBody, validateParams } from '../middleware/validate.js';
import { getPublicFreelancerProfile, updateMyProfile } from '../services/authService.js';
import { updateProfileSchema } from '../validators/authValidators.js';

const router = Router();

router.patch('/me', authenticate(), requireCsrf, validateBody(updateProfileSchema), async (req, res, next) => {
  try {
    const updated = await updateMyProfile(req.auth.user, req.body);
    res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/freelancers/:id',
  validateParams(z.object({ id: objectIdSchema })),
  async (req, res, next) => {
    try {
      const profile = await getPublicFreelancerProfile(req.validatedParams.id);
      res.status(200).json({
        success: true,
        data: profile,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
