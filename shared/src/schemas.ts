import { z } from 'zod';
import {
  ACCOMMODATION_INTENTS,
  FURNISHING_PREFERENCES,
  IMPORTANCE_LEVELS,
  LIFESTYLE_DIMENSIONS,
  ROOM_AVAILABILITIES,
  SCENARIO_KEYS,
  type LifestyleKey,
  type ScenarioKey,
} from './constants.js';
import { resolveCity, resolveLocality } from './locations.js';

export const registerSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password cannot exceed 72 characters'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const profilePromptItemSchema = z.object({
  question: z.string().trim().min(5).max(120),
  answer: z.string().trim().min(3, 'Prompt answer must be at least 3 characters').max(280),
});

export const basicProfileSchema = z.object({
  firstName: z.string().trim().min(2, 'First name must be at least 2 characters').max(40),
  age: z.coerce.number().int().min(18, 'You must be at least 18 years old').max(75),
  occupation: z.string().trim().min(2, 'Occupation is required').max(80),
  bio: z.string().trim().min(20, 'Write at least 20 characters about yourself').max(400),
  photoUrl: z
    .string()
    .trim()
    .refine(
      (val) => (val.startsWith('data:image/') ? val.length <= 2_000_000 : val.length <= 500),
      'Photo URL is too large'
    )
    .optional()
    .default(''),
  prompts: z.array(profilePromptItemSchema).max(3, 'You can answer up to 3 prompts').optional(),
});

export const PROPERTY_TYPES = ['1BHK', '2BHK', '3BHK', '4BHK+', 'studio', 'pg_shared'] as const;
export const RADIUS_OPTIONS_KM = [2, 5, 10, 15, 20] as const;

export const accommodationSchema = z
  .object({
    intent: z.enum(ACCOMMODATION_INTENTS),
    city: z
      .string()
      .trim()
      .min(2, 'Select a supported city')
      .transform((val, ctx) => {
        const city = resolveCity(val);
        if (!city) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Unsupported city "${val}". Choose from our 10 supported Indian cities.`,
          });
          return z.NEVER;
        }
        return city.name;
      }),
    preferredLocalities: z
      .array(z.string().trim().min(1))
      .min(1, 'Select at least one locality')
      .max(6),
    budgetMin: z.coerce.number().int().min(2000, 'Minimum budget must be at least ₹2,000').max(200000),
    budgetMax: z.coerce.number().int().min(2000).max(250000),
    maxDeposit: z.coerce.number().int().min(0).max(1000000).optional(),
    maintenance: z.coerce.number().int().min(0).max(50000).optional(),
    propertyType: z.enum(PROPERTY_TYPES).optional(),
    availableRooms: z.coerce.number().int().min(1).max(6).optional(),
    occupancy: z.coerce.number().int().min(1).max(10).optional(),
    amenities: z.array(z.string().trim().max(40)).max(12).optional(),
    propertyPhotos: z.array(z.string().trim().max(500)).max(6).optional(),
    workplaceLocality: z.string().trim().max(80).optional(),
    maxPreferredDistanceKm: z.coerce.number().min(1).max(50).optional(),
    moveInDate: z.string().refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid move-in date'),
    expectedStayMonths: z.coerce.number().int().min(1).max(36),
    roomAvailability: z.enum(ROOM_AVAILABILITIES),
    furnishing: z.enum(FURNISHING_PREFERENCES),
  })
  .refine((data) => data.budgetMax >= data.budgetMin, {
    message: 'Maximum budget must be greater than or equal to minimum budget',
    path: ['budgetMax'],
  })
  .superRefine((data, ctx) => {
    for (const loc of data.preferredLocalities) {
      if (!resolveLocality(data.city, loc)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Locality "${loc}" is not recognized in ${data.city}.`,
          path: ['preferredLocalities'],
        });
        break;
      }
    }
    if (data.workplaceLocality && !resolveLocality(data.city, data.workplaceLocality)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Workplace locality "${data.workplaceLocality}" is not recognized in ${data.city}.`,
        path: ['workplaceLocality'],
      });
    }
  });

function createLifestyleEntrySchema<K extends LifestyleKey>(key: K) {
  const options = LIFESTYLE_DIMENSIONS[key] as unknown as [string, ...string[]];
  return z.object({
    self: z.enum(options),
    accepted: z.array(z.enum(options)).min(1, 'Select at least one accepted option'),
    importance: z.enum(IMPORTANCE_LEVELS),
  });
}

export const lifestyleSchema = z.object({
  sleepSchedule: createLifestyleEntrySchema('sleepSchedule'),
  workArrangement: createLifestyleEntrySchema('workArrangement'),
  cleanliness: createLifestyleEntrySchema('cleanliness'),
  cookingHabits: createLifestyleEntrySchema('cookingHabits'),
  dietary: createLifestyleEntrySchema('dietary'),
  smoking: createLifestyleEntrySchema('smoking'),
  alcohol: createLifestyleEntrySchema('alcohol'),
  guestFrequency: createLifestyleEntrySchema('guestFrequency'),
  noiseSensitivity: createLifestyleEntrySchema('noiseSensitivity'),
  pets: createLifestyleEntrySchema('pets'),
  socialPreference: createLifestyleEntrySchema('socialPreference'),
  sharedExpenses: createLifestyleEntrySchema('sharedExpenses'),
});

export const scenarioAnswersSchema = z.record(
  z.enum(SCENARIO_KEYS),
  z.string().min(1)
) as z.ZodType<Partial<Record<ScenarioKey, string>>>;

export const onboardingUpdateSchema = z.object({
  basic: basicProfileSchema.optional(),
  accommodation: accommodationSchema.optional(),
  lifestyle: lifestyleSchema.optional(),
  scenarios: scenarioAnswersSchema.optional(),
  onboardingCompleted: z.boolean().optional(),
});

export const livingAgreementFieldsSchema = z.object({
  rentPaymentDate: z.string().trim().min(1).max(80),
  utilityBillSplit: z.string().trim().min(1).max(160),
  cleaningSchedule: z.string().trim().min(1).max(200),
  guestExpectations: z.string().trim().min(1).max(200),
  quietHours: z.string().trim().min(1).max(120),
  sharedGroceries: z.string().trim().min(1).max(160),
  noticePeriod: z.string().trim().min(1).max(120),
  securityDepositTerms: z.string().trim().min(1).max(200),
  additionalNotes: z.string().trim().max(400).optional().default(''),
});

export const financialCalculatorSchema = z.object({
  totalMonthlyRent: z.coerce.number().positive('Total monthly rent must be positive').max(1000000),
  totalFlatmates: z.coerce.number().int().min(2, 'Need at least 2 flatmates').max(10),
  individualContribution: z.coerce.number().positive('Individual contribution must be positive').max(1000000),
  agreementDurationMonths: z.coerce.number().int().min(1).max(36),
  expectedDepartureMonth: z.coerce.number().int().min(1).max(36),
  replacementPeriodMonths: z.coerce.number().min(0).max(12),
  monthlyFixedExpenses: z.coerce.number().min(0).max(200000).default(0),
});

export const moveInCostSchema = z.object({
  monthlyRent: z.coerce.number().positive('Monthly rent must be positive').max(1000000),
  securityDeposit: z.coerce.number().min(0).max(5000000),
  brokerage: z.coerce.number().min(0).max(1000000).default(0),
  maintenance: z.coerce.number().min(0).max(100000).default(0),
  furniture: z.coerce.number().min(0).max(1000000).default(0),
  utilities: z.coerce.number().min(0).max(100000).default(0),
  otherExpenses: z.coerce.number().min(0).max(500000).default(0),
  occupants: z.coerce.number().int().min(1, 'At least 1 occupant is required').max(10),
});

export type BasicProfile = z.infer<typeof basicProfileSchema>;
export type ProfilePromptItem = z.infer<typeof profilePromptItemSchema>;
export type AccommodationPreferences = z.infer<typeof accommodationSchema>;
export type LifestylePreferences = z.infer<typeof lifestyleSchema>;
export type ScenarioAnswers = Partial<Record<ScenarioKey, string>>;
export type LivingAgreementFields = z.infer<typeof livingAgreementFieldsSchema>;
export type FinancialCalculatorInput = z.infer<typeof financialCalculatorSchema>;
export type MoveInCostInput = z.infer<typeof moveInCostSchema>;

