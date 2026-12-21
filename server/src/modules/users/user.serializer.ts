import { resolveLocality, type ScenarioAnswers } from '@vibelease/shared';
import type { UserDocument } from './user.model.js';

function scenariosToObject(
  scenarios: UserDocument['scenarios']
): ScenarioAnswers {
  if (!scenarios) return {};
  if (scenarios instanceof Map) {
    return Object.fromEntries(scenarios.entries()) as ScenarioAnswers;
  }
  return scenarios as ScenarioAnswers;
}

export function serializeSelf(user: UserDocument) {
  return {
    id: user._id.toString(),
    email: user.email,
    isDemo: user.isDemo,
    availabilityStatus: user.availabilityStatus ?? 'active',
    onboardingCompleted: user.onboardingCompleted,
    profileVersion: user.profileVersion,
    basic: user.basic ?? null,
    accommodation: user.accommodation ?? null,
    lifestyle: user.lifestyle ?? null,
    scenarios: scenariosToObject(user.scenarios),
    savedProfiles: (user.savedProfiles ?? []).map((id) => id.toString()),
    shortlistedLocalities: user.shortlistedLocalities ?? [],
    recentlyViewed: (user.recentlyViewed ?? []).map((r) => ({
      userId: r.userId.toString(),
      viewedAt: r.viewedAt,
    })),
    savedFilters: user.savedFilters ?? null,
    createdAt: user.createdAt,
  };
}

type Candidate = Pick<UserDocument, '_id' | 'isDemo' | 'basic' | 'accommodation' | 'lifestyle'>;
type ScoringInput = Pick<UserDocument, '_id' | 'accommodation' | 'lifestyle' | 'scenarios'>;

export function publicLocality(acc: Candidate['accommodation']) {
  for (const name of acc?.preferredLocalities ?? []) {
    const locality = resolveLocality(acc?.city, name);
    if (locality) return locality;
  }
}

/**
 * Strips email, passwordHash, private scenario answers, and private workplaceLocality
 * before sending another user's profile to the frontend.
 * Only exposes public neighbourhood center coordinates for map aggregation.
 */
export function serializePublicCandidate(user: Candidate) {
  const lifestyleSummary: Record<string, string> = {};
  if (user.lifestyle) {
    for (const [key, val] of Object.entries(user.lifestyle)) {
      if (val && typeof val === 'object' && 'self' in val) {
        lifestyleSummary[key] = (val as { self: string }).self;
      }
    }
  }

  const acc = user.accommodation;
  const resolvedLoc = publicLocality(acc);

  return {
    id: user._id.toString(),
    isDemo: user.isDemo,
    basic: user.basic ?? null,
    accommodation: acc
      ? {
          intent: acc.intent,
          city: acc.city,
          preferredLocalities: acc.preferredLocalities,
          budgetMin: acc.budgetMin,
          budgetMax: acc.budgetMax,
          maxDeposit: acc.maxDeposit,
          maintenance: acc.maintenance,
          propertyType: acc.propertyType,
          availableRooms: acc.availableRooms,
          occupancy: acc.occupancy,
          amenities: acc.amenities,
          propertyPhotos: acc.propertyPhotos,
          moveInDate: acc.moveInDate,
          expectedStayMonths: acc.expectedStayMonths,
          roomAvailability: acc.roomAvailability,
          furnishing: acc.furnishing,
        }
      : null,
    publicLocalityCenter: resolvedLoc
      ? { name: resolvedLoc.name, lat: resolvedLoc.lat, lng: resolvedLoc.lng }
      : null,
    lifestyleSummary,
  };
}

export function toCompatibilityProfile(user: ScoringInput) {
  return {
    id: user._id.toString(),
    accommodation: user.accommodation,
    lifestyle: user.lifestyle,
    scenarios: scenariosToObject(user.scenarios),
  };
}
