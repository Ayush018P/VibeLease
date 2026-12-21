import {
  COMPATIBILITY_WEIGHTS,
  LIFESTYLE_DIMENSIONS,
  LIFESTYLE_LABELS,
  SCENARIOS,
  type AccommodationIntent,
  type ImportanceLevel,
  type LifestyleKey,
  type ScenarioKey,
} from './constants.js';
import { haversineKm } from './geo.js';
import { resolveCity, resolveLocality } from './locations.js';
import type { AccommodationPreferences, LifestylePreferences, ScenarioAnswers } from './schemas.js';

export interface CompatibilityProfile {
  id?: string;
  accommodation?: Partial<AccommodationPreferences>;
  lifestyle?: Partial<LifestylePreferences>;
  scenarios?: ScenarioAnswers;
}

export interface ConstraintViolation {
  code: string;
  dimension: string;
  message: string;
}

export interface CompatibilityBreakdown {
  lifestyle: number;
  scenario: number;
  budget: number;
  location: number;
  moveInTenure: number;
}

export interface CompatibilityResult {
  overallScore: number;
  isRecommended: boolean;
  breakdown: CompatibilityBreakdown;
  sharedPreferences: string[];
  differencesToDiscuss: string[];
  constraintViolations: ConstraintViolation[];
  completeness: number;
}

const IMPORTANCE_MULTIPLIER: Record<ImportanceLevel, number> = {
  flexible: 1,
  important: 2,
  non_negotiable: 3,
};

function roundScore(value: number): number {
  return Math.round(Math.max(0, Math.min(100, value)));
}

function areIntentsCompatible(a?: AccommodationIntent, b?: AccommodationIntent): boolean {
  if (!a || !b) return true; // Missing intent is handled by completeness, not a hard block
  if (a === 'looking_for_room' && b === 'looking_for_room') return false;
  if (a === 'looking_for_flatmate' && b === 'looking_for_flatmate') return false;
  return true;
}

function evaluateBudget(
  a?: Partial<AccommodationPreferences>,
  b?: Partial<AccommodationPreferences>
): { score: number; answered: boolean; violation?: ConstraintViolation; sharedNote?: string; diffNote?: string } {
  if (
    a?.budgetMin === undefined ||
    a?.budgetMax === undefined ||
    b?.budgetMin === undefined ||
    b?.budgetMax === undefined
  ) {
    return { score: 0, answered: false };
  }

  const overlapMin = Math.max(a.budgetMin, b.budgetMin);
  const overlapMax = Math.min(a.budgetMax, b.budgetMax);

  if (overlapMax < overlapMin) {
    return {
      score: 0,
      answered: true,
      violation: {
        code: 'budget_no_overlap',
        dimension: 'Budget',
        message: `Budgets do not overlap (₹${a.budgetMin.toLocaleString('en-IN')}–₹${a.budgetMax.toLocaleString('en-IN')} vs ₹${b.budgetMin.toLocaleString('en-IN')}–₹${b.budgetMax.toLocaleString('en-IN')}).`,
      },
    };
  }

  // Boundary touch (e.g. 10k-15k and 15k-20k): overlapSpan is 0, but ₹15,000 is mutually feasible
  if (overlapMax === overlapMin) {
    return {
      score: 40,
      answered: true,
      diffNote: `Budgets meet only at ₹${overlapMin.toLocaleString('en-IN')}/month — confirm exact rent & utility headroom.`,
    };
  }

  const overlapSpan = overlapMax - overlapMin;
  const unionSpan = Math.max(a.budgetMax, b.budgetMax) - Math.min(a.budgetMin, b.budgetMin);
  const ratio = unionSpan > 0 ? overlapSpan / unionSpan : 1;
  const score = roundScore(45 + ratio * 55);

  return {
    score,
    answered: true,
    sharedNote:
      score >= 70
        ? `Strong budget overlap around ₹${overlapMin.toLocaleString('en-IN')}–₹${overlapMax.toLocaleString('en-IN')}/month`
        : undefined,
    diffNote:
      score < 70
        ? `Partial budget overlap (₹${overlapMin.toLocaleString('en-IN')}–₹${overlapMax.toLocaleString('en-IN')}/month)`
        : undefined,
  };
}

function evaluateLocation(
  cityA?: string,
  cityB?: string,
  aLocs?: readonly string[],
  bLocs?: readonly string[]
): { score: number; answered: boolean; sharedNote?: string; diffNote?: string } {
  if (!aLocs?.length || !bLocs?.length) {
    return { score: 0, answered: false };
  }

  const resolvedCityA = resolveCity(cityA)?.name ?? cityA;
  const resolvedCityB = resolveCity(cityB)?.name ?? cityB;
  if (resolvedCityA && resolvedCityB && resolvedCityA !== resolvedCityB) {
    return {
      score: 0,
      answered: true,
      diffNote: `Different target cities (${resolvedCityA} vs ${resolvedCityB}).`,
    };
  }

  const setB = new Set(bLocs.map((l) => l.trim().toLowerCase()));
  const shared = aLocs.filter((loc) => setB.has(loc.trim().toLowerCase()));

  if (shared.length > 0) {
    const minLen = Math.min(aLocs.length, bLocs.length);
    const ratio = shared.length / minLen;
    const score = roundScore(50 + ratio * 50);
    return {
      score,
      answered: true,
      sharedNote: `Shared locality interest in ${shared.join(', ')}`,
    };
  }

  // Fallback to approximate aerial proximity if coordinates exist in the same city
  const cityName = resolvedCityA ?? resolvedCityB;
  if (cityName) {
    let minAerialKm: number | null = null;
    for (const locA of aLocs) {
      const resolvedA = resolveLocality(cityName, locA);
      if (!resolvedA) continue;
      for (const locB of bLocs) {
        const resolvedB = resolveLocality(cityName, locB);
        if (!resolvedB) continue;
        const dist = haversineKm(resolvedA, resolvedB);
        if (minAerialKm === null || dist < minAerialKm) {
          minAerialKm = dist;
        }
      }
    }

    if (minAerialKm !== null) {
      if (minAerialKm <= 5) {
        return {
          score: 70,
          answered: true,
          sharedNote: `Nearby preferred areas (~${minAerialKm} km approximate aerial distance)`,
        };
      }
      if (minAerialKm <= 10) {
        return {
          score: 45,
          answered: true,
          diffNote: `Adjacent areas (~${minAerialKm} km approximate aerial distance) — discuss commute.`,
        };
      }
      if (minAerialKm <= 15) {
        return {
          score: 25,
          answered: true,
          diffNote: `Separate areas (~${minAerialKm} km approximate aerial distance) — discuss commute.`,
        };
      }
    }
  }

  return {
    score: 10,
    answered: true,
    diffNote: 'No overlapping preferred localities — discuss commute trade-offs.',
  };
}

function evaluateMoveInTenure(
  a?: Partial<AccommodationPreferences>,
  b?: Partial<AccommodationPreferences>
): { score: number; answered: boolean; sharedNote?: string; diffNote?: string } {
  if (!a?.moveInDate || !b?.moveInDate || !a?.expectedStayMonths || !b?.expectedStayMonths) {
    return { score: 0, answered: false };
  }

  const dateA = Date.parse(a.moveInDate);
  const dateB = Date.parse(b.moveInDate);
  if (Number.isNaN(dateA) || Number.isNaN(dateB)) {
    return { score: 0, answered: false };
  }

  const diffDays = Math.abs(dateA - dateB) / (1000 * 60 * 60 * 24);
  let dateScore = 0.1;
  if (diffDays <= 15) dateScore = 1.0;
  else if (diffDays <= 30) dateScore = 0.75;
  else if (diffDays <= 60) dateScore = 0.45;

  const stayDiff = Math.abs(a.expectedStayMonths - b.expectedStayMonths);
  let stayScore = 0.3;
  if (stayDiff <= 2) stayScore = 1.0;
  else if (stayDiff <= 5) stayScore = 0.65;

  const score = roundScore((dateScore * 0.6 + stayScore * 0.4) * 100);
  return {
    score,
    answered: true,
    sharedNote: score >= 80 ? 'Aligned move-in timeline and expected stay duration' : undefined,
    diffNote:
      score < 60
        ? 'Different move-in dates or stay lengths — clarify lease lock-in expectations.'
        : undefined,
  };
}

function evaluateLifestyle(
  a?: Partial<LifestylePreferences>,
  b?: Partial<LifestylePreferences>
): {
  score: number;
  answeredCount: number;
  totalCount: number;
  violations: ConstraintViolation[];
  shared: string[];
  diffs: string[];
} {
  const keys = Object.keys(LIFESTYLE_DIMENSIONS) as LifestyleKey[];
  let weightedSum = 0;
  let weightTotal = 0;
  let answeredCount = 0;
  const violations: ConstraintViolation[] = [];
  const shared: string[] = [];
  const diffs: string[] = [];

  for (const key of keys) {
    const entryA = a?.[key];
    const entryB = b?.[key];
    if (!entryA || !entryB) continue;

    answeredCount += 1;
    const aAcceptsB = entryA.accepted.includes(entryB.self as never);
    const bAcceptsA = entryB.accepted.includes(entryA.self as never);

    if (!aAcceptsB && entryA.importance === 'non_negotiable') {
      violations.push({
        code: `deal_breaker_${key}_a`,
        dimension: LIFESTYLE_LABELS[key],
        message: `${LIFESTYLE_LABELS[key]} falls outside a non-negotiable household requirement.`,
      });
    }
    if (!bAcceptsA && entryB.importance === 'non_negotiable') {
      violations.push({
        code: `deal_breaker_${key}_b`,
        dimension: LIFESTYLE_LABELS[key],
        message: `${LIFESTYLE_LABELS[key]} conflicts with the other person's non-negotiable requirement.`,
      });
    }

    const weight = Math.max(
      IMPORTANCE_MULTIPLIER[entryA.importance],
      IMPORTANCE_MULTIPLIER[entryB.importance]
    );

    let dimScore = 0;
    if (aAcceptsB && bAcceptsA) {
      dimScore = entryA.self === entryB.self ? 1.0 : 0.85;
      if (entryA.self === entryB.self) {
        shared.push(`${LIFESTYLE_LABELS[key]}: aligned daily habit`);
      } else {
        shared.push(`${LIFESTYLE_LABELS[key]}: different habits, mutually acceptable`);
      }
    } else if (aAcceptsB || bAcceptsA) {
      dimScore = 0.35;
      diffs.push(`${LIFESTYLE_LABELS[key]}: one-sided acceptance — worth clarifying boundaries`);
    } else {
      dimScore = 0;
      diffs.push(`${LIFESTYLE_LABELS[key]}: differing preferences to align on`);
    }

    weightedSum += dimScore * weight;
    weightTotal += weight;
  }

  return {
    score: weightTotal > 0 ? roundScore((weightedSum / weightTotal) * 100) : 0,
    answeredCount,
    totalCount: keys.length,
    violations,
    shared,
    diffs,
  };
}

function evaluateScenarios(
  a?: ScenarioAnswers,
  b?: ScenarioAnswers
): {
  score: number;
  answeredCount: number;
  totalCount: number;
  shared: string[];
  diffs: string[];
} {
  let sum = 0;
  let answeredCount = 0;
  const shared: string[] = [];
  const diffs: string[] = [];

  for (const scenario of SCENARIOS) {
    const ansA = a?.[scenario.id as ScenarioKey];
    const ansB = b?.[scenario.id as ScenarioKey];
    if (!ansA || !ansB) continue;

    const optA = scenario.options.find((o) => o.value === ansA);
    const optB = scenario.options.find((o) => o.value === ansB);
    if (!optA || !optB) continue;

    answeredCount += 1;
    const rankDiff = Math.abs(optA.stanceRank - optB.stanceRank);

    if (rankDiff === 0) {
      sum += 1.0;
      shared.push(`${scenario.title}: shared household expectation`);
    } else if (rankDiff === 1) {
      sum += 0.6;
      diffs.push(`${scenario.title}: slight difference in approach — easy compromise topic`);
    } else {
      sum += 0.15;
      diffs.push(`${scenario.title}: contrasting expectations — discuss before signing`);
    }
  }

  return {
    score: answeredCount > 0 ? roundScore((sum / answeredCount) * 100) : 0,
    answeredCount,
    totalCount: SCENARIOS.length,
    shared,
    diffs,
  };
}

export function calculateCompatibility(
  profileA: CompatibilityProfile,
  profileB: CompatibilityProfile
): CompatibilityResult {
  const constraintViolations: ConstraintViolation[] = [];
  const sharedPreferences: string[] = [];
  const differencesToDiscuss: string[] = [];

  const cityA = resolveCity(profileA.accommodation?.city)?.name ?? profileA.accommodation?.city;
  const cityB = resolveCity(profileB.accommodation?.city)?.name ?? profileB.accommodation?.city;
  if (cityA && cityB && cityA !== cityB) {
    constraintViolations.push({
      code: 'cross_city_mismatch',
      dimension: 'Target city',
      message: `Different target cities (${cityA} vs ${cityB}).`,
    });
  }

  if (!areIntentsCompatible(profileA.accommodation?.intent, profileB.accommodation?.intent)) {
    constraintViolations.push({
      code: 'accommodation_intent_mismatch',
      dimension: 'Accommodation intent',
      message: 'Accommodation intents are not complementary (e.g., both already have separate rooms or both need an existing room).',
    });
  }

  const budget = evaluateBudget(profileA.accommodation, profileB.accommodation);
  if (budget.violation) constraintViolations.push(budget.violation);
  if (budget.sharedNote) sharedPreferences.push(budget.sharedNote);
  if (budget.diffNote) differencesToDiscuss.push(budget.diffNote);

  const location = evaluateLocation(
    profileA.accommodation?.city,
    profileB.accommodation?.city,
    profileA.accommodation?.preferredLocalities,
    profileB.accommodation?.preferredLocalities
  );
  if (location.sharedNote) sharedPreferences.push(location.sharedNote);
  if (location.diffNote) differencesToDiscuss.push(location.diffNote);

  const moveInTenure = evaluateMoveInTenure(profileA.accommodation, profileB.accommodation);
  if (moveInTenure.sharedNote) sharedPreferences.push(moveInTenure.sharedNote);
  if (moveInTenure.diffNote) differencesToDiscuss.push(moveInTenure.diffNote);

  const lifestyle = evaluateLifestyle(profileA.lifestyle, profileB.lifestyle);
  constraintViolations.push(...lifestyle.violations);
  sharedPreferences.push(...lifestyle.shared);
  differencesToDiscuss.push(...lifestyle.diffs);

  const scenario = evaluateScenarios(profileA.scenarios, profileB.scenarios);
  sharedPreferences.push(...scenario.shared);
  differencesToDiscuss.push(...scenario.diffs);

  const breakdown: CompatibilityBreakdown = {
    lifestyle: lifestyle.score,
    scenario: scenario.score,
    budget: budget.score,
    location: location.score,
    moveInTenure: moveInTenure.score,
  };

  // Missing categories receive 0 so missing answers are never rewarded
  const rawWeighted =
    breakdown.lifestyle * COMPATIBILITY_WEIGHTS.lifestyle +
    breakdown.scenario * COMPATIBILITY_WEIGHTS.scenario +
    breakdown.budget * COMPATIBILITY_WEIGHTS.budget +
    breakdown.location * COMPATIBILITY_WEIGHTS.location +
    breakdown.moveInTenure * COMPATIBILITY_WEIGHTS.moveInTenure;

  const totalItems = lifestyle.totalCount + scenario.totalCount + 3;
  const answeredItems =
    lifestyle.answeredCount +
    scenario.answeredCount +
    (budget.answered ? 1 : 0) +
    (location.answered ? 1 : 0) +
    (moveInTenure.answered ? 1 : 0);

  const completeness = roundScore((answeredItems / totalItems) * 100);
  const overallScore = roundScore(rawWeighted);

  return {
    overallScore,
    isRecommended: constraintViolations.length === 0 && overallScore >= 40,
    breakdown,
    sharedPreferences: sharedPreferences.slice(0, 8),
    differencesToDiscuss: differencesToDiscuss.slice(0, 8),
    constraintViolations,
    completeness,
  };
}

