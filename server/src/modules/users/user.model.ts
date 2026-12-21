import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type {
  AccommodationPreferences,
  BasicProfile,
  LifestylePreferences,
  ScenarioAnswers,
} from '@vibelease/shared';

export interface GeoPoint {
  type: 'Point';
  coordinates: [number, number]; // [lng, lat]
}

export interface SavedFilters {
  city?: string;
  locality?: string;
  radiusKm?: number | null;
  budgetMax?: string;
  intent?: string;
  smoking?: string;
  dietary?: string;
}

export interface UserDocument extends Document {
  _id: Types.ObjectId;
  email: string;
  passwordHash?: string;
  authProvider: 'local' | 'google' | 'both';
  googleSub?: string;
  isDemo: boolean;
  isActive: boolean;
  availabilityStatus: 'active' | 'paused';
  onboardingCompleted: boolean;
  profileVersion: number;
  basic?: BasicProfile;
  accommodation?: AccommodationPreferences;
  locationPoint?: GeoPoint;
  lifestyle?: LifestylePreferences;
  scenarios?: ScenarioAnswers;
  savedProfiles: Types.ObjectId[];
  shortlistedLocalities: string[];
  recentlyViewed: { userId: Types.ObjectId; viewedAt: Date }[];
  savedFilters?: SavedFilters;
  createdAt: Date;
  updatedAt: Date;
}

const lifestyleEntrySchema = new Schema(
  {
    self: { type: String, required: true },
    accepted: { type: [String], required: true },
    importance: { type: String, enum: ['flexible', 'important', 'non_negotiable'], required: true },
  },
  { _id: false }
);

const userSchema = new Schema<UserDocument>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: false, select: false },
    authProvider: { type: String, enum: ['local', 'google', 'both'], default: 'local' },
    googleSub: { type: String, sparse: true, unique: true },
    isDemo: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    availabilityStatus: { type: String, enum: ['active', 'paused'], default: 'active', index: true },
    onboardingCompleted: { type: Boolean, default: false, index: true },
    profileVersion: { type: Number, default: 1 },
    basic: {
      firstName: { type: String, trim: true },
      age: { type: Number },
      occupation: { type: String, trim: true },
      bio: { type: String, trim: true },
      photoUrl: { type: String, default: '' },
      prompts: {
        type: [
          {
            question: { type: String, required: true, trim: true },
            answer: { type: String, required: true, trim: true },
          },
        ],
        default: [],
        _id: false,
      },
    },
    accommodation: {
      intent: { type: String },
      city: { type: String, trim: true },
      preferredLocalities: { type: [String], default: [] },
      budgetMin: { type: Number },
      budgetMax: { type: Number },
      maxDeposit: { type: Number },
      maintenance: { type: Number },
      propertyType: { type: String },
      availableRooms: { type: Number },
      occupancy: { type: Number },
      amenities: { type: [String], default: [] },
      propertyPhotos: { type: [String], default: [] },
      workplaceLocality: { type: String, trim: true },
      maxPreferredDistanceKm: { type: Number },
      moveInDate: { type: String },
      expectedStayMonths: { type: Number },
      roomAvailability: { type: String },
      furnishing: { type: String },
    },
    locationPoint: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: {
        type: [Number],
      },
    },
    lifestyle: {
      sleepSchedule: lifestyleEntrySchema,
      workArrangement: lifestyleEntrySchema,
      cleanliness: lifestyleEntrySchema,
      cookingHabits: lifestyleEntrySchema,
      dietary: lifestyleEntrySchema,
      smoking: lifestyleEntrySchema,
      alcohol: lifestyleEntrySchema,
      guestFrequency: lifestyleEntrySchema,
      noiseSensitivity: lifestyleEntrySchema,
      pets: lifestyleEntrySchema,
      socialPreference: lifestyleEntrySchema,
      sharedExpenses: lifestyleEntrySchema,
    },
    scenarios: {
      type: Map,
      of: String,
      default: {},
    },
    savedProfiles: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [] },
    shortlistedLocalities: { type: [String], default: [] },
    recentlyViewed: {
      type: [
        {
          userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
          viewedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
      _id: false,
    },
    savedFilters: {
      city: { type: String },
      locality: { type: String },
      radiusKm: { type: Number },
      budgetMax: { type: String },
      intent: { type: String },
      smoking: { type: String },
      dietary: { type: String },
    },
  },
  { timestamps: true }
);

userSchema.index({
  isDemo: 1,
  isActive: 1,
  availabilityStatus: 1,
  onboardingCompleted: 1,
  'accommodation.city': 1,
  'accommodation.preferredLocalities': 1,
  'accommodation.budgetMin': 1,
  'accommodation.budgetMax': 1,
});

userSchema.index({ locationPoint: '2dsphere' });

export const UserModel = mongoose.model<UserDocument>('User', userSchema);
