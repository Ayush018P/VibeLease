export const PUNE_LOCALITIES = [
  'Baner',
  'Balewadi',
  'Bavdhan',
  'Wakad',
  'Hinjawadi',
  'Kharadi',
  'Viman Nagar',
  'Kothrud',
  'Aundh',
  'Koregaon Park',
  'Shivajinagar',
  'Magarpatta',
] as const;

export type PuneLocality = (typeof PUNE_LOCALITIES)[number];

export const ACCOMMODATION_INTENTS = [
  'looking_for_flatmate',
  'looking_for_room',
  'search_together',
] as const;
export type AccommodationIntent = (typeof ACCOMMODATION_INTENTS)[number];

export const ROOM_AVAILABILITIES = ['private_room', 'shared_room', 'not_applicable'] as const;
export type RoomAvailability = (typeof ROOM_AVAILABILITIES)[number];

export const FURNISHING_PREFERENCES = [
  'fully_furnished',
  'semi_furnished',
  'unfurnished',
  'any',
] as const;
export type FurnishingPreference = (typeof FURNISHING_PREFERENCES)[number];

export const IMPORTANCE_LEVELS = ['flexible', 'important', 'non_negotiable'] as const;
export type ImportanceLevel = (typeof IMPORTANCE_LEVELS)[number];

export const LIFESTYLE_DIMENSIONS = {
  sleepSchedule: ['early_bird', 'moderate', 'night_owl'],
  workArrangement: ['wfh_full', 'hybrid', 'office_full', 'student'],
  cleanliness: ['spotless', 'tidy', 'relaxed'],
  cookingHabits: ['daily_home_cook', 'occasional_cook', 'tiffin_or_order'],
  dietary: ['veg_only', 'eggetarian', 'non_veg_no_home_cook', 'non_veg_all'],
  smoking: ['no_smoking', 'outside_only', 'smoker_friendly'],
  alcohol: ['no_alcohol', 'occasional_private', 'social_at_home'],
  guestFrequency: ['rarely', 'weekends_only', 'frequent'],
  noiseSensitivity: ['very_quiet', 'moderate', 'lively'],
  pets: ['no_pets', 'pet_friendly', 'have_pet'],
  socialPreference: ['independent', 'friendly_occasional', 'close_knit'],
  sharedExpenses: ['strictly_split_all', 'utilities_only', 'flexible_split'],
} as const;

export type LifestyleKey = keyof typeof LIFESTYLE_DIMENSIONS;
export type LifestyleValue<K extends LifestyleKey> = (typeof LIFESTYLE_DIMENSIONS)[K][number];

export const LIFESTYLE_LABELS: Record<LifestyleKey, string> = {
  sleepSchedule: 'Sleep schedule',
  workArrangement: 'Work arrangement',
  cleanliness: 'Cleanliness expectations',
  cookingHabits: 'Cooking habits',
  dietary: 'Dietary preferences',
  smoking: 'Smoking preferences',
  alcohol: 'Alcohol preferences',
  guestFrequency: 'Guest frequency',
  noiseSensitivity: 'Noise sensitivity',
  pets: 'Pet preferences',
  socialPreference: 'Social preference',
  sharedExpenses: 'Shared expenses',
};

export const LIFESTYLE_OPTION_LABELS: Record<string, string> = {
  early_bird: 'Early bird (before 11 PM)',
  moderate: 'Moderate (11 PM – 12:30 AM)',
  night_owl: 'Night owl (after 12:30 AM)',
  wfh_full: 'Full-time WFH',
  hybrid: 'Hybrid (2–3 days office)',
  office_full: 'Full-time office / campus',
  student: 'Full-time student',
  spotless: 'Spotless daily',
  tidy: 'Tidy & weekly reset',
  relaxed: 'Relaxed / lived-in',
  daily_home_cook: 'Daily home cooking',
  occasional_cook: 'Occasional cooking',
  tiffin_or_order: 'Tiffin / ordering mostly',
  veg_only: 'Vegetarian only',
  eggetarian: 'Eggetarian',
  non_veg_no_home_cook: 'Non-veg outside only',
  non_veg_all: 'Non-veg cooked at home',
  no_smoking: 'Strictly non-smoking',
  outside_only: 'Balcony / outside only',
  smoker_friendly: 'Smoking friendly',
  no_alcohol: 'No alcohol at home',
  occasional_private: 'Occasional / personal',
  social_at_home: 'Social drinks at home',
  rarely: 'Rarely / prior notice',
  weekends_only: 'Weekends mostly',
  frequent: 'Frequent visitors',
  very_quiet: 'Very quiet household',
  lively: 'Lively / music & calls OK',
  no_pets: 'No pets',
  pet_friendly: 'Pet friendly',
  have_pet: 'Have a pet',
  independent: 'Independent / polite',
  friendly_occasional: 'Friendly & occasional hangouts',
  close_knit: 'Close-knit / shared meals',
  strictly_split_all: 'Split all shared items equally',
  utilities_only: 'Split rent & utilities only',
  flexible_split: 'Flexible / informal settling',
};

export interface ScenarioDefinition {
  id: ScenarioKey;
  title: string;
  prompt: string;
  options: readonly {
    value: string;
    label: string;
    stanceRank: number; // 0 = structured/strict, 1 = balanced, 2 = flexible/casual
  }[];
}

export const SCENARIO_KEYS = [
  'delayed_rent',
  'overnight_guests',
  'shared_groceries',
  'dirty_common_spaces',
  'electricity_dispute',
  'work_from_home',
  'early_departure',
  'personal_boundaries',
  'late_night_noise',
  'conflict_resolution',
] as const;

export type ScenarioKey = (typeof SCENARIO_KEYS)[number];

export const SCENARIOS: readonly ScenarioDefinition[] = [
  {
    id: 'delayed_rent',
    title: 'Delayed rent payment',
    prompt: 'If a flatmate is short on rent by 4–5 days due to salary delay, how should it be handled?',
    options: [
      { value: 'strict_on_time', label: 'Keep a dedicated buffer so rent is never late', stanceRank: 0 },
      { value: 'advance_notice_once', label: 'Acceptable once with 5 days prior notice and landlord consent', stanceRank: 1 },
      { value: 'cover_and_settle', label: 'Flatmates can cover temporarily and settle within the week', stanceRank: 2 },
    ],
  },
  {
    id: 'overnight_guests',
    title: 'Overnight guests',
    prompt: 'How should overnight guests (friends, partners, family) be coordinated?',
    options: [
      { value: 'rare_with_approval', label: 'Only occasionally and after explicit check-in with flatmates', stanceRank: 0 },
      { value: 'heads_up_48h', label: 'Fine on weekends with a 48-hour heads-up in the group chat', stanceRank: 1 },
      { value: 'open_with_courtesy', label: 'Welcome anytime as long as common spaces stay respectful', stanceRank: 2 },
    ],
  },
  {
    id: 'shared_groceries',
    title: 'Shared grocery expenses',
    prompt: 'How do you prefer to handle staples like oil, milk, tea, and cleaning supplies?',
    options: [
      { value: 'separate_everything', label: 'Everyone buys and tracks their own groceries separately', stanceRank: 0 },
      { value: 'staples_splitwise', label: 'Split basic staples & cleaning supplies via Splitwise', stanceRank: 1 },
      { value: 'communal_pool', label: 'Monthly pooled fund for shared kitchen essentials', stanceRank: 2 },
    ],
  },
  {
    id: 'dirty_common_spaces',
    title: 'Dirty common spaces',
    prompt: 'When dishes or the living room are left messy for more than a day, what works best?',
    options: [
      { value: 'fixed_rota_or_maid', label: 'Stick to a strict daily cleanup rule or scheduled maid', stanceRank: 0 },
      { value: 'gentle_reminder', label: 'Send a polite message in the flat chat to clear it by evening', stanceRank: 1 },
      { value: 'relaxed_weekend_reset', label: 'Ignore minor clutter during weekdays and reset on weekends', stanceRank: 2 },
    ],
  },
  {
    id: 'electricity_dispute',
    title: 'Electricity bill disputes',
    prompt: 'One flatmate runs an AC 10+ hours a day while another rarely uses theirs. How should the bill be split?',
    options: [
      { value: 'submeter_or_proportional', label: 'Install room sub-meters or adjust shares proportionally', stanceRank: 0 },
      { value: 'seasonal_discussion', label: 'Split equally normally, but revisit if summer bills spike', stanceRank: 1 },
      { value: 'always_equal', label: 'Always split equally to keep accounting simple', stanceRank: 2 },
    ],
  },
  {
    id: 'work_from_home',
    title: 'Working from home',
    prompt: 'When someone takes regular work calls from the flat during the day:',
    options: [
      { value: 'bedroom_calls_only', label: 'Keep work calls inside bedrooms with headphones on', stanceRank: 0 },
      { value: 'shared_schedule', label: 'Share peak call hours so common spaces stay quiet when needed', stanceRank: 1 },
      { value: 'common_area_ok', label: 'Working from the living room with normal call volume is fine', stanceRank: 2 },
    ],
  },
  {
    id: 'early_departure',
    title: 'Unexpected early departure',
    prompt: 'If a flatmate has to relocate mid-lease during an 11-month agreement:',
    options: [
      { value: 'find_replacement_or_pay', label: 'Must pay rent until a mutually approved replacement moves in', stanceRank: 0 },
      { value: 'one_month_notice', label: 'One full month notice + deposit covers any overlap gap', stanceRank: 1 },
      { value: 'flexible_team_search', label: 'Everyone helps find a replacement within 2–3 weeks', stanceRank: 2 },
    ],
  },
  {
    id: 'personal_boundaries',
    title: 'Personal boundaries',
    prompt: 'How do you feel about borrowing personal items (headphones, cookware, groceries) without asking?',
    options: [
      { value: 'always_ask_first', label: 'Never without asking first, even for small items', stanceRank: 0 },
      { value: 'ask_for_non_consumables', label: 'Ask for personal items; small kitchen staples are fine to share', stanceRank: 1 },
      { value: 'relaxed_sharing', label: 'Relaxed sharing as long as items are replaced or cleaned', stanceRank: 2 },
    ],
  },
  {
    id: 'late_night_noise',
    title: 'Late-night noise',
    prompt: 'What is your expectation for quiet hours on weekday nights?',
    options: [
      { value: 'strict_10_30', label: 'Strict quiet hours after 10:30 PM (headphones only)', stanceRank: 0 },
      { value: 'reasonable_11_30', label: 'Low volume after 11:30 PM; quick kitchen use is fine', stanceRank: 1 },
      { value: 'flexible_midnight', label: 'Flexible until 1 AM as long as bedroom doors are closed', stanceRank: 2 },
    ],
  },
  {
    id: 'conflict_resolution',
    title: 'Conflict resolution',
    prompt: 'When an ongoing household irritation comes up, how should flatmates address it?',
    options: [
      { value: 'scheduled_house_talk', label: 'Address it directly in a calm 15-minute house check-in', stanceRank: 0 },
      { value: 'direct_message_first', label: 'Bring it up privately over text first before a group chat', stanceRank: 1 },
      { value: 'let_small_things_go', label: 'Let minor issues pass unless they repeat frequently', stanceRank: 2 },
    ],
  },
] as const;

export const COMPATIBILITY_WEIGHTS = {
  lifestyle: 0.35,
  scenario: 0.30,
  budget: 0.15,
  location: 0.10,
  moveInTenure: 0.10,
} as const;

export const PROFILE_PROMPTS = [
  'My ideal Sunday looks like...',
  'Living with me means...',
  'One household rule I swear by...',
  'My biggest flatmate pet peeve...',
  'My 2 AM routine is...',
  'Something you should know before living with me...',
] as const;

export type ProfilePromptQuestion = (typeof PROFILE_PROMPTS)[number];

