import { Router } from 'express';
import { z } from 'zod';
import { loginSchema, registerSchema } from '@vibelease/shared';
import { authRateLimiter, requireAuth } from '../../middleware/auth.js';
import { ensureDemoEnvironment } from '../demo/demo.seed.js';
import { InteractionModel } from '../matches/interaction.model.js';
import { MatchModel } from '../matches/match.model.js';
import { UserModel } from '../users/user.model.js';
import { serializeSelf } from '../users/user.serializer.js';
import {
  authenticateUser,
  authenticateWithGoogle,
  clearAuthCookies,
  registerUser,
  setAuthCookies,
} from './auth.service.js';

export const authRouter = Router();

authRouter.post('/register', authRateLimiter, async (req, res, next) => {
  try {
    const { email, password } = registerSchema.parse(req.body);
    const user = await registerUser(email, password);
    const csrfToken = setAuthCookies(res, user);
    res.status(201).json({ user: serializeSelf(user), csrfToken });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authRateLimiter, async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const user = await authenticateUser(email, password);
    const csrfToken = setAuthCookies(res, user);
    res.json({ user: serializeSelf(user), csrfToken });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/google', authRateLimiter, async (req, res, next) => {
  try {
    const { credential } = z.object({ credential: z.string().min(1) }).parse(req.body);
    const user = await authenticateWithGoogle(credential);
    const csrfToken = setAuthCookies(res, user);
    res.json({ user: serializeSelf(user), csrfToken });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/demo-session', authRateLimiter, async (_req, res, next) => {
  try {
    const demoExplorer = await ensureDemoEnvironment();
    const csrfToken = setAuthCookies(res, demoExplorer);
    res.json({ user: serializeSelf(demoExplorer), csrfToken });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  clearAuthCookies(res);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: serializeSelf(req.user!) });
});

authRouter.delete('/account', requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!._id;
    await Promise.all([
      UserModel.deleteOne({ _id: userId }),
      InteractionModel.deleteMany({ $or: [{ fromUserId: userId }, { toUserId: userId }] }),
      MatchModel.updateMany({ users: userId }, { $set: { status: 'unmatched' } }),
    ]);
    clearAuthCookies(res);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

