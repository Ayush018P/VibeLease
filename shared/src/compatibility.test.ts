import { describe, expect, it } from 'vitest';
import {
  calculateCompatibility,
  type CompatibilityProfile,
  type LifestylePreferences,
  type ScenarioAnswers,
} from './index.js';

function makeLifestyle(overrides: Partial<LifestylePreferences> = {}): LifestylePreferences {
  return {
    sleepSchedule: { self: 'moderate', accepted: ['moderate', 'early_bird'], importance: 'important' },
    workArrangement: { self: 'hybrid', accepted: ['hybrid', 'office_full'], importance: 'flexible' },
    cleanliness: { self: 'tidy', accepted: ['spotless', 'tidy'], importance: 'important' },
    cookingHabits: { self: 'occasional_cook', accepted: ['daily_home_cook', 'occasional_cook'], importance: 'flexible' },
    dietary: { self: 'veg_only', accepted: ['veg_only', 'eggetarian'], importance: 'non_negotiable' },
    smoking: { self: 'no_smoking', accepted: ['no_smoking'], importance: 'non_negotiable' },
    alcohol: { self: 'occasional_private', accepted: ['no_alcohol', 'occasional_private'], importance: 'flexible' },
    guestFrequency: { self: 'weekends_only', accepted: ['rarely', 'weekends_only'], importance: 'important' },
    noiseSensitivity: { self: 'moderate', accepted: ['very_quiet', 'moderate'], importance: 'important' },
    pets: { self: 'no_pets', accepted: ['no_pets', 'pet_friendly'], importance: 'flexible' },
    socialPreference: { self: 'friendly_occasional', accepted: ['independent', 'friendly_occasional'], importance: 'flexible' },
    sharedExpenses: { self: 'strictly_split_all', accepted: ['strictly_split_all'], importance: 'important' },
    ...overrides,
  };
}

const baseScenarios: ScenarioAnswers = {
  delayed_rent: 'advance_notice_once',
  overnight_guests: 'heads_up_48h',
  shared_groceries: 'staples_splitwise',
  dirty_common_spaces: 'gentle_reminder',
  electricity_dispute: 'seasonal_discussion',
  work_from_home: 'shared_schedule',
  early_departure: 'one_month_notice',
  personal_boundaries: 'ask_for_non_consumables',
  late_night_noise: 'reasonable_11_30',
  conflict_resolution: 'direct_message_first',
};

function makeProfile(overrides: Partial<CompatibilityProfile> = {}): CompatibilityProfile {
  return {
    accommodation: {
      intent: 'looking_for_flatmate',
      city: 'Pune',
      preferredLocalities: ['Baner', 'Balewadi'],
      budgetMin: 12000,
      budgetMax: 18000,
      moveInDate: '2026-05-01',
      expectedStayMonths: 11,
      roomAvailability: 'private_room',
      furnishing: 'semi_furnished',
    },
    lifestyle: makeLifestyle(),
    scenarios: { ...baseScenarios },
    ...overrides,
  };
}

describe('calculateCompatibility', () => {
  it('scores identical complementary profiles at 100 with full completeness', () => {
    const a = makeProfile();
    const b = makeProfile({
      accommodation: { ...a.accommodation!, intent: 'looking_for_room' },
    });

    const result = calculateCompatibility(a, b);
    expect(result.overallScore).toBe(100);
    expect(result.completeness).toBe(100);
    expect(result.constraintViolations).toHaveLength(0);
    expect(result.isRecommended).toBe(true);
  });

  it('flags completely incompatible profiles with deal-breakers and low score', () => {
    const a = makeProfile();
    const b = makeProfile({
      accommodation: {
        intent: 'looking_for_room',
        city: 'Pune',
        preferredLocalities: ['Kharadi'],
        budgetMin: 25000,
        budgetMax: 35000,
        moveInDate: '2026-09-01',
        expectedStayMonths: 3,
        roomAvailability: 'not_applicable',
        furnishing: 'fully_furnished',
      },
      lifestyle: {
        sleepSchedule: { self: 'night_owl', accepted: ['night_owl'], importance: 'non_negotiable' },
        workArrangement: { self: 'wfh_full', accepted: ['wfh_full'], importance: 'important' },
        cleanliness: { self: 'relaxed', accepted: ['relaxed'], importance: 'important' },
        cookingHabits: { self: 'tiffin_or_order', accepted: ['tiffin_or_order'], importance: 'important' },
        dietary: { self: 'non_veg_all', accepted: ['non_veg_all'], importance: 'non_negotiable' },
        smoking: { self: 'smoker_friendly', accepted: ['smoker_friendly'], importance: 'non_negotiable' },
        alcohol: { self: 'social_at_home', accepted: ['social_at_home'], importance: 'important' },
        guestFrequency: { self: 'frequent', accepted: ['frequent'], importance: 'important' },
        noiseSensitivity: { self: 'lively', accepted: ['lively'], importance: 'important' },
        pets: { self: 'have_pet', accepted: ['have_pet'], importance: 'important' },
        socialPreference: { self: 'close_knit', accepted: ['close_knit'], importance: 'important' },
        sharedExpenses: { self: 'flexible_split', accepted: ['flexible_split'], importance: 'important' },
      },
      scenarios: {
        delayed_rent: 'cover_and_settle',
        overnight_guests: 'open_with_courtesy',
        shared_groceries: 'communal_pool',
        dirty_common_spaces: 'relaxed_weekend_reset',
        electricity_dispute: 'always_equal',
        work_from_home: 'common_area_ok',
        early_departure: 'flexible_team_search',
        personal_boundaries: 'relaxed_sharing',
        late_night_noise: 'flexible_midnight',
        conflict_resolution: 'let_small_things_go',
      },
    });

    const result = calculateCompatibility(a, b);
    expect(result.isRecommended).toBe(false);
    expect(result.constraintViolations.length).toBeGreaterThanOrEqual(3);
    expect(result.breakdown.budget).toBe(0);
    expect(result.overallScore).toBeLessThan(30);
  });

  it('evaluates asymmetric preferences in both directions', () => {
    const a = makeProfile();
    const b = makeProfile({
      accommodation: { ...a.accommodation!, intent: 'looking_for_room' },
      lifestyle: makeLifestyle({
        // B accepts A's tidy habit, but B is relaxed and A only accepts spotless/tidy
        cleanliness: { self: 'relaxed', accepted: ['spotless', 'tidy', 'relaxed'], importance: 'flexible' },
      }),
    });

    const result = calculateCompatibility(a, b);
    expect(result.breakdown.lifestyle).toBeLessThan(100);
    expect(result.differencesToDiscuss.some((d) => d.includes('Cleanliness'))).toBe(true);
  });

  it('does not reward missing values and tracks completeness separately', () => {
    const a = makeProfile({ scenarios: {} });
    const b = makeProfile({
      accommodation: { ...a.accommodation!, intent: 'looking_for_room' },
      scenarios: {},
    });

    const result = calculateCompatibility(a, b);
    expect(result.breakdown.scenario).toBe(0);
    expect(result.completeness).toBeLessThan(100);
    expect(result.overallScore).toBe(70); // 100% on 70% of weights, 0% on 30% scenario weight
  });

  it('detects non-negotiable deal-breaker violations even if other categories match', () => {
    const a = makeProfile();
    const b = makeProfile({
      accommodation: { ...a.accommodation!, intent: 'looking_for_room' },
      lifestyle: makeLifestyle({
        smoking: { self: 'outside_only', accepted: ['no_smoking', 'outside_only'], importance: 'flexible' },
      }),
    });

    const result = calculateCompatibility(a, b);
    expect(result.constraintViolations.some((v) => v.code === 'deal_breaker_smoking_a')).toBe(true);
    expect(result.isRecommended).toBe(false);
  });

  it('handles budget boundary touch (single point overlap) without failing', () => {
    const a = makeProfile({
      accommodation: { ...makeProfile().accommodation!, budgetMin: 10000, budgetMax: 15000 },
    });
    const b = makeProfile({
      accommodation: {
        ...makeProfile().accommodation!,
        intent: 'looking_for_room',
        budgetMin: 15000,
        budgetMax: 22000,
      },
    });

    const result = calculateCompatibility(a, b);
    expect(result.breakdown.budget).toBe(40);
    expect(result.constraintViolations.some((v) => v.code === 'budget_no_overlap')).toBe(false);
  });

  it('flags non-overlapping budgets as a constraint violation', () => {
    const a = makeProfile({
      accommodation: { ...makeProfile().accommodation!, budgetMin: 8000, budgetMax: 12000 },
    });
    const b = makeProfile({
      accommodation: {
        ...makeProfile().accommodation!,
        intent: 'looking_for_room',
        budgetMin: 16000,
        budgetMax: 22000,
      },
    });

    const result = calculateCompatibility(a, b);
    expect(result.breakdown.budget).toBe(0);
    expect(result.constraintViolations.some((v) => v.code === 'budget_no_overlap')).toBe(true);
    expect(result.isRecommended).toBe(false);
  });

  it('is strictly deterministic across repeated invocations', () => {
    const a = makeProfile();
    const b = makeProfile({ accommodation: { ...a.accommodation!, intent: 'search_together' } });

    const first = calculateCompatibility(a, b);
    const second = calculateCompatibility(a, b);
    expect(first).toEqual(second);
  });

  it('reflects updated preferences immediately', () => {
    const a = makeProfile();
    const b = makeProfile({
      accommodation: {
        ...a.accommodation!,
        intent: 'looking_for_room',
        preferredLocalities: ['Kharadi'],
      },
    });

    const before = calculateCompatibility(a, b);
    const updatedB = makeProfile({
      accommodation: {
        ...a.accommodation!,
        intent: 'looking_for_room',
        preferredLocalities: ['Baner'],
      },
    });
    const after = calculateCompatibility(a, updatedB);
    expect(after.breakdown.location).toBeGreaterThan(before.breakdown.location);
    expect(after.overallScore).toBeGreaterThan(before.overallScore);
  });
});

