import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Router } from 'express';
import { Types } from 'mongoose';
import multer from 'multer';
import { z } from 'zod';
import {
  calculateCompatibility,
  getPrimaryGeoCoordinates,
  haversineKm,
  onboardingUpdateSchema,
  resolveCity,
  resolveLocality,
} from '@vibelease/shared';
import { requireAuth } from '../../middleware/auth.js';
import { AppError } from '../../utils/errors.js';
import { canonicalPairId } from '../../utils/pair.js';
import { InteractionModel } from '../matches/interaction.model.js';
import { MatchModel } from '../matches/match.model.js';
import { assertTargetUserValid } from '../matches/matches.service.js';
import { UserModel } from './user.model.js';
import {
  serializePublicCandidate,
  serializeSelf,
  toCompatibilityProfile,
} from './user.serializer.js';

const isServerless = process.env.VERCEL === '1';
const uploadDir = path.resolve(process.cwd(), 'uploads');
if (!isServerless && !fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage: isServerless
    ? multer.memoryStorage()
    : multer.diskStorage({
        destination: (_req, _file, cb) => cb(null, uploadDir),
        filename: (_req, file, cb) => {
          const ext =
            file.mimetype === 'image/png' ? '.png' : file.mimetype === 'image/webp' ? '.webp' : '.jpg';
          cb(null, `${crypto.randomUUID()}${ext}`);
        },
      }),
  limits: { fileSize: isServerless ? 1024 * 1024 : 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new AppError(400, 'Only JPEG, PNG, and WebP images are allowed', 'INVALID_FILE_TYPE'));
      return;
    }
    cb(null, true);
  },
});

const preferencesUpdateSchema = z.object({
  availabilityStatus: z.enum(['active', 'paused']).optional(),
  targetCity: z.string().trim().min(2).optional(),
  savedFilters: z
    .object({
      city: z.string().optional(),
      locality: z.string().optional(),
      radiusKm: z.number().nullable().optional(),
      budgetMax: z.string().optional(),
      intent: z.string().optional(),
      smoking: z.string().optional(),
      dietary: z.string().optional(),
    })
    .optional(),
});

export const usersRouter = Router();
export const uploadsRouter = Router();

async function assertUnblocked(viewer: Types.ObjectId, target: Types.ObjectId) {
  const pairId = canonicalPairId(viewer.toString(), target.toString());
  if (await InteractionModel.exists({ pairId, type: 'block' })) {
    throw new AppError(403, 'Profile is unavailable', 'FORBIDDEN');
  }
}

uploadsRouter.get('/:filename', requireAuth, async (req, res, next) => {
  try {
    const filename = String(req.params.filename);
    if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(filename)) {
      throw new AppError(404, 'Photo not found', 'NOT_FOUND');
    }
    const viewer = req.user!;
    const owners = await UserModel.find({ 'basic.photoUrl': `/uploads/${filename}` })
      .select('isActive isDemo onboardingCompleted availabilityStatus').limit(2);
    const owner = owners[0];
    if (owners.length !== 1 || !owner?.isActive || owner.isDemo !== viewer.isDemo) {
      throw new AppError(404, 'Photo not found', 'NOT_FOUND');
    }
    if (!owner._id.equals(viewer._id)) {
      await assertUnblocked(viewer._id, owner._id);
      if (!owner.onboardingCompleted || owner.availabilityStatus === 'paused') {
        throw new AppError(403, 'Photo unavailable', 'FORBIDDEN');
      }
    }
    res.set('Cache-Control', 'private, no-store');
    res.sendFile(filename, { root: uploadDir, cacheControl: false });
  } catch (err) {
    next(err);
  }
});

usersRouter.put('/me/onboarding', requireAuth, async (req, res, next) => {
  try {
    const payload = onboardingUpdateSchema.parse(req.body);
    const user = req.user!;

    if (payload.basic) {
      const photo = payload.basic.photoUrl;
      if (photo?.startsWith('/uploads/') && photo !== user.basic?.photoUrl) {
        throw new AppError(403, 'Use your own uploaded photo', 'FORBIDDEN');
      }
      user.basic = { ...user.basic, ...payload.basic };
    }
    if (payload.accommodation) {
      user.accommodation = payload.accommodation;
      const coords = getPrimaryGeoCoordinates(
        payload.accommodation.city,
        payload.accommodation.preferredLocalities
      );
      if (coords) {
        user.locationPoint = { type: 'Point', coordinates: coords };
      } else {
        user.set('locationPoint', undefined);
      }
    }
    if (payload.lifestyle) {
      user.lifestyle = payload.lifestyle;
    }
    if (payload.scenarios) {
      user.scenarios = payload.scenarios;
    }
    if (typeof payload.onboardingCompleted === 'boolean') {
      user.onboardingCompleted = payload.onboardingCompleted;
    }

    user.profileVersion = (user.profileVersion ?? 1) + 1;
    await user.save();

    res.json({ user: serializeSelf(user) });
  } catch (err) {
    next(err);
  }
});

usersRouter.put('/me/preferences', requireAuth, async (req, res, next) => {
  try {
    const payload = preferencesUpdateSchema.parse(req.body);
    const user = req.user!;

    if (payload.availabilityStatus) {
      user.availabilityStatus = payload.availabilityStatus;
    }
    if (payload.targetCity) {
      const city = resolveCity(payload.targetCity);
      if (!city) {
        throw new AppError(400, `Unsupported city "${payload.targetCity}"`, 'INVALID_CITY');
      }
      if (user.accommodation) {
        user.accommodation.city = city.name;
      }
    }
    if (payload.savedFilters !== undefined) {
      user.savedFilters = payload.savedFilters;
    }

    await user.save();
    res.json({ user: serializeSelf(user) });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/me/save-profile', requireAuth, async (req, res, next) => {
  try {
    const { targetUserId } = z.object({ targetUserId: z.string().min(1) }).parse(req.body);
    if (!Types.ObjectId.isValid(targetUserId)) {
      throw new AppError(400, 'Invalid user ID', 'INVALID_ID');
    }
    const user = req.user!;
    const idx = user.savedProfiles.findIndex((id) => id.toString() === targetUserId);
    if (idx >= 0) {
      user.savedProfiles.splice(idx, 1);
    } else {
      const target = await assertTargetUserValid(user, targetUserId);
      await assertUnblocked(user._id, target._id);
      user.savedProfiles.push(target._id);
    }
    await user.save();
    res.json({ savedProfiles: user.savedProfiles.map((id) => id.toString()) });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/me/shortlist-locality', requireAuth, async (req, res, next) => {
  try {
    const { locality } = z.object({ locality: z.string().trim().min(1).max(80) }).parse(req.body);
    const user = req.user!;
    const idx = user.shortlistedLocalities.findIndex(
      (l) => l.toLowerCase() === locality.toLowerCase()
    );
    if (idx >= 0) {
      user.shortlistedLocalities.splice(idx, 1);
    } else {
      user.shortlistedLocalities.push(locality);
    }
    await user.save();
    res.json({ shortlistedLocalities: user.shortlistedLocalities });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/me/recently-viewed', requireAuth, async (req, res, next) => {
  try {
    const { targetUserId } = z.object({ targetUserId: z.string().min(1) }).parse(req.body);
    if (!Types.ObjectId.isValid(targetUserId)) {
      throw new AppError(400, 'Invalid user ID', 'INVALID_ID');
    }
    const user = req.user!;
    const target = await assertTargetUserValid(user, targetUserId);
    await assertUnblocked(user._id, target._id);
    user.recentlyViewed = user.recentlyViewed.filter(
      (r) => r.userId.toString() !== targetUserId
    );
    user.recentlyViewed.unshift({
      userId: new Types.ObjectId(targetUserId),
      viewedAt: new Date(),
    });
    user.recentlyViewed = user.recentlyViewed.slice(0, 15);
    await user.save();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/me/photo', requireAuth, upload.single('photo'), async (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError(400, 'No image file provided', 'NO_FILE');
    }
    const user = req.user!;
    const photoUrl = isServerless
      ? `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`
      : `/uploads/${req.file.filename}`;
    user.basic = {
      firstName: user.basic?.firstName ?? '',
      age: user.basic?.age ?? 18,
      occupation: user.basic?.occupation ?? '',
      bio: user.basic?.bio ?? '',
      photoUrl,
    };
    await user.save();
    res.json({ photoUrl, user: serializeSelf(user) });
  } catch (err) {
    next(err);
  }
});

usersRouter.get('/me/saved-profiles', requireAuth, async (req, res, next) => {
  try {
    const currentUser = req.user!;
    const savedIds = currentUser.savedProfiles ?? [];
    if (savedIds.length === 0) {
      res.json({ items: [] });
      return;
    }

    const blocks = await InteractionModel.find({
      $or: [
        { fromUserId: currentUser._id, type: 'block' },
        { toUserId: currentUser._id, type: 'block' },
      ],
    });
    const blockedIds = new Set<string>();
    for (const b of blocks) {
      blockedIds.add(b.fromUserId.toString());
      blockedIds.add(b.toUserId.toString());
    }

    const users = await UserModel.find({
      _id: { $in: savedIds },
      isDemo: currentUser.isDemo,
      isActive: true,
      availabilityStatus: { $ne: 'paused' },
      onboardingCompleted: true,
    });

    const selfProfile = toCompatibilityProfile(currentUser);
    const items = users
      .filter((u) => !blockedIds.has(u._id.toString()))
      .map((u) => ({
        profile: serializePublicCandidate(u),
        compatibility: calculateCompatibility(selfProfile, toCompatibilityProfile(u)),
      }));

    res.json({ items });
  } catch (err) {
    next(err);
  }
});

usersRouter.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const currentUser = req.user!;
    const targetId = String(req.params.id);
    if (!Types.ObjectId.isValid(targetId)) {
      throw new AppError(400, 'Invalid user ID', 'INVALID_ID');
    }

    const target = await UserModel.findById(targetId);
    if (!target || !target.isActive || target.isDemo !== currentUser.isDemo) {
      throw new AppError(404, 'Profile not found', 'NOT_FOUND');
    }

    const pairId = canonicalPairId(currentUser._id.toString(), target._id.toString());
    const [block, match] = await Promise.all([
      InteractionModel.findOne({ pairId, type: 'block' }),
      MatchModel.findOne({ pairId, status: 'active' }),
    ]);

    if (block) {
      throw new AppError(403, 'Profile is unavailable', 'FORBIDDEN');
    }

    const compatibility = calculateCompatibility(
      toCompatibilityProfile(currentUser),
      toCompatibilityProfile(target)
    );

    const myLocName = currentUser.accommodation?.preferredLocalities?.[0];
    const myLoc =
      currentUser.accommodation?.city && myLocName
        ? resolveLocality(currentUser.accommodation.city, myLocName)
        : undefined;
    const theirLocName = target.accommodation?.preferredLocalities?.[0];
    const theirLoc =
      target.accommodation?.city && theirLocName
        ? resolveLocality(target.accommodation.city, theirLocName)
        : undefined;

    const approximateDistanceKm =
      myLoc && theirLoc ? haversineKm(myLoc, theirLoc) : null;

    res.json({
      profile: serializePublicCandidate(target),
      compatibility,
      approximateDistanceKm,
      isSaved: (currentUser.savedProfiles ?? []).some((id) => id.toString() === targetId),
      matchId: match?._id.toString() ?? null,
    });
  } catch (err) {
    next(err);
  }
});
