import { z } from 'zod';
import { Router } from 'express';
import {
  calculateCompatibility,
  ACCOMMODATION_INTENTS,
  LIFESTYLE_DIMENSIONS,
  haversineKmExact,
  resolveCity,
  resolveLocality,
} from '@vibelease/shared';
import { requireAuth } from '../../middleware/auth.js';
import { InteractionModel } from '../matches/interaction.model.js';
import { MatchModel } from '../matches/match.model.js';
import { UserModel, type UserDocument } from '../users/user.model.js';
import { publicLocality, serializePublicCandidate, toCompatibilityProfile } from '../users/user.serializer.js';

export const discoveryRouter = Router();

const scalar = z.string().trim().min(1);
const decimal = scalar.regex(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i).transform(Number);
const positiveInt = scalar.regex(/^\d+$/).transform(Number).pipe(z.number().int().positive().safe());
const filters = z.object({
  page: positiveInt.default('1'),
  limit: positiveInt.pipe(z.number().max(20)).default('10'),
  city: scalar.optional(),
  locality: scalar.optional(),
  centerLat: decimal.pipe(z.number().min(-90).max(90)).optional(),
  centerLng: decimal.pipe(z.number().min(-180).max(180)).optional(),
  radiusKm: decimal.pipe(z.number().finite().positive()).optional(),
  occupancy: positiveInt.optional(),
  occupancyMin: positiveInt.optional(),
  budgetMax: decimal.pipe(z.number().finite().nonnegative()).optional(),
  moveInBefore: z.string().date().optional(),
  intent: z.enum(ACCOMMODATION_INTENTS).optional(),
  smoking: z.enum(LIFESTYLE_DIMENSIONS.smoking).optional(),
  dietary: z.enum(LIFESTYLE_DIMENSIONS.dietary).optional(),
  alcohol: z.enum(LIFESTYLE_DIMENSIONS.alcohol).optional(),
  pets: z.enum(LIFESTYLE_DIMENSIONS.pets).optional(),
  workArrangement: z.enum(LIFESTYLE_DIMENSIONS.workArrangement).optional(),
  sleepSchedule: z.enum(LIFESTYLE_DIMENSIONS.sleepSchedule).optional(),
  cleanliness: z.enum(LIFESTYLE_DIMENSIONS.cleanliness).optional(),
  guestFrequency: z.enum(LIFESTYLE_DIMENSIONS.guestFrequency).optional(),
}).refine(q => Number.isSafeInteger(q.page * q.limit), 'Page offset is too large')
  .refine(q => (q.centerLat === undefined) === (q.centerLng === undefined), 'Supply both coordinates')
  .refine(q => !q.occupancy || !q.occupancyMin, 'Choose exact or minimum occupancy');

type Candidate = Pick<UserDocument, '_id' | 'isDemo' | 'basic' | 'accommodation' | 'lifestyle' | 'scenarios'>;
const projection = 'isDemo basic lifestyle scenarios ' +
  'accommodation.intent accommodation.city accommodation.preferredLocalities ' +
  'accommodation.budgetMin accommodation.budgetMax accommodation.maxDeposit ' +
  'accommodation.maintenance accommodation.propertyType accommodation.availableRooms ' +
  'accommodation.occupancy accommodation.amenities accommodation.propertyPhotos ' +
  'accommodation.moveInDate accommodation.expectedStayMonths accommodation.roomAvailability ' +
  'accommodation.furnishing';

discoveryRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const currentUser = req.user!;
    const {
      page, limit, city, locality, centerLat, centerLng, radiusKm, intent, occupancy,
      occupancyMin, budgetMax, moveInBefore, smoking, dietary, alcohol, pets,
      workArrangement, sleepSchedule, cleanliness, guestFrequency,
    } = filters.parse(req.query);
    const home = resolveCity(currentUser.accommodation?.city);
    const targetCity = city ? resolveCity(city) : home;
    const selected = resolveLocality(targetCity?.name, locality);
    const sameCity = home && home.id === targetCity?.id;
    const reference = centerLat !== undefined && centerLng !== undefined
      ? { lat: centerLat, lng: centerLng }
      : selected ?? (sameCity ? publicLocality(currentUser.accommodation) : undefined) ?? targetCity?.center;
    if ((city && !targetCity) || (locality && !selected) || (radiusKm && !reference)) {
      throw new z.ZodError([{
        code: 'custom', message: 'Select a supported city and locality or a valid radius center',
        path: [city && !targetCity ? 'city' : locality ? 'locality' : 'radiusKm'],
      }]);
    }

    const [outgoingInteractions, incomingBlocks, existingMatches] = await Promise.all([
      InteractionModel.find({ fromUserId: currentUser._id }).select('toUserId -_id').lean(),
      InteractionModel.find({ toUserId: currentUser._id, type: 'block' }).select('fromUserId -_id').lean(),
      MatchModel.find({ users: currentUser._id }).select('users -_id').lean(),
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
    const ownIntent = currentUser.accommodation?.intent;
    if (ownIntent === 'looking_for_room' || ownIntent === 'looking_for_flatmate') {
      query['accommodation.intent'] = { $ne: ownIntent, ...(intent && { $eq: intent }) };
    } else if (intent) {
      query['accommodation.intent'] = intent;
    }
    if (smoking) query['lifestyle.smoking.self'] = smoking;
    if (dietary) query['lifestyle.dietary.self'] = dietary;
    if (alcohol) query['lifestyle.alcohol.self'] = alcohol;
    if (pets) query['lifestyle.pets.self'] = pets;
    if (workArrangement) query['lifestyle.workArrangement.self'] = workArrangement;
    if (sleepSchedule) query['lifestyle.sleepSchedule.self'] = sleepSchedule;
    if (cleanliness) query['lifestyle.cleanliness.self'] = cleanliness;
    if (guestFrequency) query['lifestyle.guestFrequency.self'] = guestFrequency;
    if (occupancy) query['accommodation.occupancy'] = occupancy;
    if (occupancyMin) query['accommodation.occupancy'] = { $gte: occupancyMin };
    if (budgetMax !== undefined) {
      query['accommodation.budgetMin'] = { $lte: budgetMax };
    }
    if (moveInBefore) {
      query['accommodation.moveInDate'] = { $lte: moveInBefore };
    }

    const self = toCompatibilityProfile(currentUser);
    if (targetCity && !sameCity && self.accommodation) {
      self.accommodation = { ...self.accommodation, city: targetCity.name, preferredLocalities: [] };
    }

    const distances = new Map<string, number>();
    function score(candidate: Candidate) {
      const acc = candidate.accommodation;
      if (selected && !radiusKm && !acc?.preferredLocalities?.some(
        name => resolveLocality(acc.city, name)?.id === selected.id
      )) return;

      const point = publicLocality(acc);
      let distance: number | undefined;
      if (reference && point) {
        distance = distances.get(point.id);
        if (distance === undefined) {
          distance = haversineKmExact(reference, point);
          distances.set(point.id, distance);
        }
      }
      if (radiusKm && (distance === undefined || distance > radiusKm)) return;
      const compatibility = calculateCompatibility(self, toCompatibilityProfile(candidate));
      if (compatibility.constraintViolations.length) return;
      return {
        candidate, compatibility,
        approximateDistanceKm: distance === undefined ? null : Math.round(distance * 10) / 10,
      };
    }

    const scan = () => UserModel.find(query).select(projection).sort({ _id: 1 })
      .lean<Candidate[]>().cursor({ batchSize: 100 });
    const start = (page - 1) * limit;
    const end = start + limit;
    const shallow = end <= 200;
    const neighbourhoodCounts: Record<string, number> = Object.create(null);
    type Result = NonNullable<ReturnType<typeof score>>;
    const buckets = Array.from({ length: 101 }, () => ({ count: 0, best: [] as Result[] }));
    let total = 0;
    let lowest = 100;

    // The cursor breaks ties by ID. Evict the latest ID at the lowest retained score.
    for await (const candidate of scan()) {
      const item = score(candidate);
      if (!item) continue;
      total++;
      const rank = item.compatibility.overallScore;
      const bucket = buckets[rank]!;
      bucket.count++;
      for (const name of candidate.accommodation?.preferredLocalities ?? []) {
        const key = resolveLocality(candidate.accommodation?.city, name)?.name ?? name;
        neighbourhoodCounts[key] = (neighbourhoodCounts[key] ?? 0) + 1;
      }
      if (!shallow || (total > end && rank <= lowest)) continue;
      bucket.best.push(item);
      lowest = Math.min(lowest, rank);
      if (total > end) {
        buckets[lowest]!.best.pop();
        while (!buckets[lowest]!.best.length) lowest++;
      }
    }

    let results: Result[] = [];
    if (shallow) {
      results = buckets.reverse().flatMap(bucket => bucket.best).slice(start);
    } else if (start < total) {
      // Each score owns a consecutive range of global positions, in ascending ID order.
      const offsets: number[] = [];
      let offset = 0;
      for (let i = 100; i >= 0; i--) {
        offsets[i] = offset;
        offset += buckets[i]!.count;
      }
      let collected = 0;
      for await (const candidate of scan()) {
        const item = score(candidate);
        if (!item) continue;
        const rank = item.compatibility.overallScore;
        const position = offsets[rank]!;
        offsets[rank] = position + 1;
        if (position < start || position >= end) continue;
        results[position - start] = item;
        if (++collected === Math.min(limit, total - start)) break;
      }
    }
    const paginated = results.filter(Boolean).map(item => ({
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
