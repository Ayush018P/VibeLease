import { Router } from 'express';
import {
  calculateCompatibility,
  haversineKm,
  resolveCity,
  resolveLocality,
  type LatLng,
} from '@vibelease/shared';
import { requireAuth } from '../../middleware/auth.js';
import { InteractionModel } from '../matches/interaction.model.js';
import { MatchModel } from '../matches/match.model.js';
import { UserModel } from '../users/user.model.js';
import { serializePublicCandidate, toCompatibilityProfile } from '../users/user.serializer.js';

export const discoveryRouter = Router();

discoveryRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const currentUser = req.user!;
    const rawPage = Number(req.query.page ?? 1);
    const rawLimit = Number(req.query.limit ?? 10);
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(20, Math.floor(rawLimit)) : 10;

    const requestedCity = typeof req.query.city === 'string' && req.query.city ? req.query.city : undefined;
    const targetCity =
      resolveCity(requestedCity) ?? resolveCity(currentUser.accommodation?.city);

    const locality = typeof req.query.locality === 'string' && req.query.locality ? req.query.locality : undefined;
    const intent = typeof req.query.intent === 'string' && req.query.intent ? req.query.intent : undefined;
    const smoking = typeof req.query.smoking === 'string' && req.query.smoking ? req.query.smoking : undefined;
    const dietary = typeof req.query.dietary === 'string' && req.query.dietary ? req.query.dietary : undefined;
    const alcohol = typeof req.query.alcohol === 'string' && req.query.alcohol ? req.query.alcohol : undefined;
    const pets = typeof req.query.pets === 'string' && req.query.pets ? req.query.pets : undefined;
    const workArrangement =
      typeof req.query.workArrangement === 'string' && req.query.workArrangement
        ? req.query.workArrangement
        : undefined;
    const sleepSchedule =
      typeof req.query.sleepSchedule === 'string' && req.query.sleepSchedule
        ? req.query.sleepSchedule
        : undefined;
    const cleanliness =
      typeof req.query.cleanliness === 'string' && req.query.cleanliness
        ? req.query.cleanliness
        : undefined;
    const guestFrequency =
      typeof req.query.guestFrequency === 'string' && req.query.guestFrequency
        ? req.query.guestFrequency
        : undefined;
    const occupancy = req.query.occupancy ? Number(req.query.occupancy) : undefined;
    const budgetMax = req.query.budgetMax ? Number(req.query.budgetMax) : undefined;
    const radiusKm = req.query.radiusKm ? Number(req.query.radiusKm) : undefined;
    const centerLat = req.query.centerLat ? Number(req.query.centerLat) : undefined;
    const centerLng = req.query.centerLng ? Number(req.query.centerLng) : undefined;
    const moveInBefore =
      typeof req.query.moveInBefore === 'string' && req.query.moveInBefore
        ? req.query.moveInBefore
        : undefined;

    const [outgoingInteractions, incomingBlocks, existingMatches] = await Promise.all([
      InteractionModel.find({ fromUserId: currentUser._id }).select('toUserId'),
      InteractionModel.find({ toUserId: currentUser._id, type: 'block' }).select('fromUserId'),
      MatchModel.find({ users: currentUser._id }).select('users'),
    ]);

    const excludedIds = new Set<string>([currentUser._id.toString()]);
    for (const i of outgoingInteractions) excludedIds.add(i.toUserId.toString());
    for (const b of incomingBlocks) excludedIds.add(b.fromUserId.toString());
    for (const m of existingMatches) {
      for (const uid of m.users) excludedIds.add(uid.toString());
    }

    const query: Record<string, unknown> = {
      _id: { $nin: Array.from(excludedIds) },
      isDemo: currentUser.isDemo,
      isActive: true,
      availabilityStatus: { $ne: 'paused' },
      onboardingCompleted: true,
    };

    if (targetCity) {
      query['accommodation.city'] = targetCity.name;
    }
    if (locality && (!radiusKm || !Number.isFinite(radiusKm))) {
      query['accommodation.preferredLocalities'] = locality;
    }
    if (intent) query['accommodation.intent'] = intent;
    if (smoking) query['lifestyle.smoking.self'] = smoking;
    if (dietary) query['lifestyle.dietary.self'] = dietary;
    if (alcohol) query['lifestyle.alcohol.self'] = alcohol;
    if (pets) query['lifestyle.pets.self'] = pets;
    if (workArrangement) query['lifestyle.workArrangement.self'] = workArrangement;
    if (sleepSchedule) query['lifestyle.sleepSchedule.self'] = sleepSchedule;
    if (cleanliness) query['lifestyle.cleanliness.self'] = cleanliness;
    if (guestFrequency) query['lifestyle.guestFrequency.self'] = guestFrequency;
    if (occupancy && Number.isFinite(occupancy)) query['accommodation.occupancy'] = occupancy;
    if (budgetMax && !Number.isNaN(budgetMax)) {
      query['accommodation.budgetMin'] = { $lte: budgetMax };
    }
    if (moveInBefore) {
      query['accommodation.moveInDate'] = { $lte: moveInBefore };
    }

    // Determine reference point for aerial radius filtering (never uses private user coordinates)
    let referencePoint: LatLng | null = null;
    if (
      centerLat !== undefined &&
      centerLng !== undefined &&
      Number.isFinite(centerLat) &&
      Number.isFinite(centerLng)
    ) {
      referencePoint = { lat: centerLat, lng: centerLng };
    } else if (targetCity && locality) {
      const locDef = resolveLocality(targetCity.name, locality);
      if (locDef) referencePoint = { lat: locDef.lat, lng: locDef.lng };
    } else if (targetCity && currentUser.accommodation?.preferredLocalities?.[0]) {
      const locDef = resolveLocality(
        targetCity.name,
        currentUser.accommodation.preferredLocalities[0]
      );
      if (locDef) referencePoint = { lat: locDef.lat, lng: locDef.lng };
    } else if (targetCity) {
      referencePoint = targetCity.center;
    }

    const candidates = await UserModel.find(query).limit(200);
    const selfProfile = toCompatibilityProfile(currentUser);
    if (requestedCity && targetCity && selfProfile.accommodation) {
      selfProfile.accommodation = { ...selfProfile.accommodation, city: targetCity.name };
    }

    const scoredWithDistance = candidates
      .map((candidate) => {
        const compatibility = calculateCompatibility(selfProfile, toCompatibilityProfile(candidate));
        const primaryLocName = candidate.accommodation?.preferredLocalities?.[0];
        const candidateLoc =
          candidate.accommodation?.city && primaryLocName
            ? resolveLocality(candidate.accommodation.city, primaryLocName)
            : undefined;
        const approximateDistanceKm =
          referencePoint && candidateLoc
            ? haversineKm(referencePoint, { lat: candidateLoc.lat, lng: candidateLoc.lng })
            : null;
        return { candidate, compatibility, approximateDistanceKm };
      })
      .filter((item) => item.compatibility.constraintViolations.length === 0)
      .filter((item) => {
        if (!radiusKm || !Number.isFinite(radiusKm) || !referencePoint) return true;
        if (item.approximateDistanceKm === null) return false;
        return item.approximateDistanceKm <= radiusKm;
      })
      .sort((a, b) => b.compatibility.overallScore - a.compatibility.overallScore);

    const neighbourhoodCounts: Record<string, number> = {};
    for (const item of scoredWithDistance) {
      for (const loc of item.candidate.accommodation?.preferredLocalities ?? []) {
        neighbourhoodCounts[loc] = (neighbourhoodCounts[loc] ?? 0) + 1;
      }
    }

    const total = scoredWithDistance.length;
    const start = (page - 1) * limit;
    const paginated = scoredWithDistance.slice(start, start + limit).map((item) => ({
      profile: serializePublicCandidate(item.candidate),
      compatibility: item.compatibility,
      approximateDistanceKm: item.approximateDistanceKm,
    }));

    res.json({
      city: targetCity ? { id: targetCity.id, name: targetCity.name } : null,
      neighbourhoodCounts,
      items: paginated,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
});
