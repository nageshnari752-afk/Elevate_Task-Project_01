import { Router } from 'express';
import {
  authenticate,
  getCookieOptions,
  requireCsrf,
  SESSION_COOKIE_NAME,
} from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { loginUser, logoutSession, registerUser } from '../services/authService.js';
import { loginSchema, registerSchema } from '../validators/authValidators.js';

const router = Router();

router.post('/register', authLimiter, validateBody(registerSchema), async (req, res, next) => {
  try {
    const { jwtToken, csrfToken, user } = await registerUser(req.body);
    res.cookie(SESSION_COOKIE_NAME, jwtToken, getCookieOptions());
    res.status(201).json({
      success: true,
      data: { user, csrfToken },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', authLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    const { jwtToken, csrfToken, user } = await loginUser(req.body);
    res.cookie(SESSION_COOKIE_NAME, jwtToken, getCookieOptions());
    res.status(200).json({
      success: true,
      data: { user, csrfToken },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', authenticate(), requireCsrf, async (req, res, next) => {
  try {
    await logoutSession(req.auth.session);
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    });
    res.status(200).json({
      success: true,
      data: { loggedOut: true },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate(), (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.auth.user.toSafeJSON(),
      csrfToken: req.auth.csrfToken,
    },
  });
});

export default router;
