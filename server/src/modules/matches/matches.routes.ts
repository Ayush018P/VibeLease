import { Router } from 'express';
import { z } from 'zod';
import { calculateCompatibility, recommendSharedNeighbourhoods } from '@vibelease/shared';
import { requireAuth } from '../../middleware/auth.js';
import { AppError } from '../../utils/errors.js';
import { UserModel } from '../users/user.model.js';
import { serializePublicCandidate, toCompatibilityProfile } from '../users/user.serializer.js';
import {
  blockUser,
  getAuthorizedMatch,
  getUserMatchOverview,
  recordInteraction,
  reportUser,
} from './matches.service.js';

const interactSchema = z.object({
  targetUserId: z.string().min(1),
  action: z.enum(['connect', 'pass']),
});

const ruleResponseSchema = z.object({
  topic: z.string().trim().min(2).max(120),
  stance: z.enum(['agree', 'discuss', 'prefer_alternative']),
  note: z.string().trim().max(300).optional().default(''),
});

const reportSchema = z.object({
  targetUserId: z.string().min(1),
  reason: z.string().trim().min(3).max(100),
  details: z.string().trim().max(500).optional().default(''),
});

export const matchesRouter = Router();

matchesRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const overview = await getUserMatchOverview(req.user!);
    res.json(overview);
  } catch (err) {
    next(err);
  }
});

matchesRouter.post('/interact', requireAuth, async (req, res, next) => {
  try {
    const { targetUserId, action } = interactSchema.parse(req.body);
    const result = await recordInteraction(req.user!, targetUserId, action);
    res.json({
      matched: result.matched,
      matchId: result.match?._id.toString() ?? null,
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:matchId/review', requireAuth, async (req, res, next) => {
  try {
    const match = await getAuthorizedMatch(String(req.params.matchId), req.user!._id);
    const otherId = match.users[0].equals(req.user!._id) ? match.users[1] : match.users[0];
    const otherUser = await UserModel.findById(otherId);
    if (!otherUser) {
      throw new AppError(404, 'Matched user not found', 'USER_NOT_FOUND');
    }

    const compatibility = calculateCompatibility(
      toCompatibilityProfile(req.user!),
      toCompatibilityProfile(otherUser)
    );

    res.json({
      matchId: match._id.toString(),
      otherUser: serializePublicCandidate(otherUser),
      compatibility,
      ruleResponses: match.ruleResponses.map((r) => ({
        userId: r.userId.toString(),
        topic: r.topic,
        stance: r.stance,
        note: r.note,
        updatedAt: r.updatedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:matchId/ideal-neighbourhoods', requireAuth, async (req, res, next) => {
  try {
    const match = await getAuthorizedMatch(String(req.params.matchId), req.user!._id);
    const otherId = match.users[0].equals(req.user!._id) ? match.users[1] : match.users[0];
    const otherUser = await UserModel.findById(otherId);
    if (!otherUser) {
      throw new AppError(404, 'Matched user not found', 'USER_NOT_FOUND');
    }

    const city = req.user!.accommodation?.city ?? otherUser.accommodation?.city ?? '';
    const recommendations = recommendSharedNeighbourhoods(
      city,
      {
        preferredLocalities: req.user!.accommodation?.preferredLocalities,
        workplaceLocality: req.user!.accommodation?.workplaceLocality,
        maxPreferredDistanceKm: req.user!.accommodation?.maxPreferredDistanceKm,
      },
      {
        preferredLocalities: otherUser.accommodation?.preferredLocalities,
        workplaceLocality: otherUser.accommodation?.workplaceLocality,
        maxPreferredDistanceKm: otherUser.accommodation?.maxPreferredDistanceKm,
      },
      5
    );

    res.json({
      city,
      recommendations,
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.post('/:matchId/rules', requireAuth, async (req, res, next) => {
  try {
    const match = await getAuthorizedMatch(String(req.params.matchId), req.user!._id);
    const { topic, stance, note } = ruleResponseSchema.parse(req.body);

    const existingIdx = match.ruleResponses.findIndex(
      (r) => r.userId.equals(req.user!._id) && r.topic === topic
    );

    const entry = {
      userId: req.user!._id,
      topic,
      stance,
      note,
      updatedAt: new Date(),
    };

    if (existingIdx >= 0) {
      match.ruleResponses[existingIdx] = entry;
    } else {
      match.ruleResponses.push(entry);
    }

    await match.save();
    res.json({
      ruleResponses: match.ruleResponses.map((r) => ({
        userId: r.userId.toString(),
        topic: r.topic,
        stance: r.stance,
        note: r.note,
        updatedAt: r.updatedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.post('/:matchId/unmatch', requireAuth, async (req, res, next) => {
  try {
    const match = await getAuthorizedMatch(String(req.params.matchId), req.user!._id);
    match.status = 'unmatched';
    await match.save();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

matchesRouter.post('/block', requireAuth, async (req, res, next) => {
  try {
    const { targetUserId } = z.object({ targetUserId: z.string().min(1) }).parse(req.body);
    await blockUser(req.user!, targetUserId);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

matchesRouter.post('/report', requireAuth, async (req, res, next) => {
  try {
    const { targetUserId, reason, details } = reportSchema.parse(req.body);
    await reportUser(req.user!, targetUserId, reason, details);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

