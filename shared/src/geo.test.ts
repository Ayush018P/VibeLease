import { describe, expect, it } from 'vitest';
import {
  accommodationSchema,
  calculateCompatibility,
  getPrimaryGeoCoordinates,
  haversineKm,
  haversineKmExact,
  recommendSharedNeighbourhoods,
  resolveCity,
  searchCities,
  searchLocalities,
} from './index.js';

describe('Multi-city locations, Fuse search, and geo calculations', () => {
  it('retains sub-display distances and handles antipodes', () => {
    const origin = { lat: 0, lng: 0 };
    const near = { lat: 0.0001, lng: 0 };
    expect(haversineKmExact(origin, near)).toBeCloseTo(0.0111195, 6);
    expect(haversineKm(origin, near)).toBe(0);
    expect(haversineKmExact(origin, { lat: 0, lng: 180 })).toBeCloseTo(Math.PI * 6371);
  });

  it('resolves city aliases and fuzzy city queries', () => {
    expect(resolveCity('Bangalore')?.name).toBe('Bengaluru');
    expect(resolveCity('Gurgaon')?.name).toBe('Gurugram');
    expect(resolveCity('Bombay')?.name).toBe('Mumbai');

    expect(searchCities('banglore')[0]?.name).toBe('Bengaluru');
    expect(searchCities('gurgaon')[0]?.name).toBe('Gurugram');
  });

  it('performs local fuzzy locality search filtered by selected city', () => {
    expect(searchLocalities('Pune', 'hinj')[0]?.name).toBe('Hinjawadi');
    expect(searchLocalities('Bengaluru', 'koram')[0]?.name).toBe('Koramangala');
    expect(searchLocalities('Hyderabad', 'gachi')[0]?.name).toBe('Gachibowli');
    expect(searchLocalities('Pune', 'koram')).toHaveLength(0);
  });

  it('validates localities against the chosen city in accommodationSchema', () => {
    const valid = accommodationSchema.safeParse({
      intent: 'looking_for_room',
      city: 'Bangalore',
      preferredLocalities: ['Koramangala'],
      budgetMin: 15000,
      budgetMax: 22000,
      moveInDate: '2026-05-01',
      expectedStayMonths: 11,
      roomAvailability: 'private_room',
      furnishing: 'semi_furnished',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.city).toBe('Bengaluru');
    }

    const invalidLoc = accommodationSchema.safeParse({
      intent: 'looking_for_room',
      city: 'Bengaluru',
      preferredLocalities: ['Baner'], // Pune locality inside Bengaluru
      budgetMin: 15000,
      budgetMax: 22000,
      moveInDate: '2026-05-01',
      expectedStayMonths: 11,
      roomAvailability: 'private_room',
      furnishing: 'semi_furnished',
    });
    expect(invalidLoc.success).toBe(false);
  });

  it('computes accurate aerial Haversine distances and handles missing coordinates safely', () => {
    const baner = { lat: 18.559, lng: 73.7868 };
    const kharadi = { lat: 18.5515, lng: 73.9348 };
    const km = haversineKm(baner, kharadi);
    expect(km).toBeGreaterThan(14);
    expect(km).toBeLessThan(17);

    expect(getPrimaryGeoCoordinates('UnknownCity', ['Nowhere'])).toBeNull();
    expect(getPrimaryGeoCoordinates('Pune', [])).toBeNull();
  });

  it('excludes cross-city profiles in compatibility engine', () => {
    const res = calculateCompatibility(
      {
        accommodation: {
          intent: 'looking_for_flatmate',
          city: 'Pune',
          preferredLocalities: ['Baner'],
          budgetMin: 12000,
          budgetMax: 18000,
          moveInDate: '2026-05-01',
          expectedStayMonths: 11,
        },
      },
      {
        accommodation: {
          intent: 'looking_for_room',
          city: 'Bengaluru',
          preferredLocalities: ['Koramangala'],
          budgetMin: 12000,
          budgetMax: 18000,
          moveInDate: '2026-05-01',
          expectedStayMonths: 11,
        },
      }
    );
    expect(res.constraintViolations.some((v) => v.code === 'cross_city_mismatch')).toBe(true);
    expect(res.isRecommended).toBe(false);
  });

  it('ranks shared neighbourhoods balancing both participants', () => {
    const recs = recommendSharedNeighbourhoods(
      'Bengaluru',
      {
        preferredLocalities: ['Indiranagar', 'Domlur'],
        workplaceLocality: 'Indiranagar',
        maxPreferredDistanceKm: 10,
      },
      {
        preferredLocalities: ['Indiranagar', 'Koramangala'],
        workplaceLocality: 'Koramangala',
        maxPreferredDistanceKm: 10,
      },
      5
    );

    expect(recs.length).toBeGreaterThanOrEqual(3);
    expect(recs[0]?.name).toBe('Indiranagar');
    expect(recs[0]?.sharedShortlist).toBe(true);
    expect(recs[0]?.withinBothLimits).toBe(true);
    expect(recs[0]?.googleMapsUrl).toContain('https://www.google.com/maps/dir/?api=1&destination=');
  });
});

