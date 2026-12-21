import Fuse from 'fuse.js';
import {
  CITIES,
  resolveCity,
  resolveLocality,
  type CityDefinition,
  type LocalityDefinition,
} from './locations.js';

export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes straight-line (aerial) distance in kilometers using the Haversine formula.
 * Rounded to 1 decimal place. Not a road/driving distance.
 */
export function haversineKm(a: LatLng, b: LatLng): number {
  return Math.round(haversineKmExact(a, b) * 10) / 10;
}

export function haversineKmExact(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const clamped = Math.min(1, Math.max(0, h));
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(clamped), Math.sqrt(1 - clamped));
}

const cityFuse = new Fuse([...CITIES], {
  keys: ['name', 'aliases', 'state'],
  threshold: 0.35,
  ignoreLocation: true,
});

export function searchCities(query: string): CityDefinition[] {
  const trimmed = query.trim();
  if (!trimmed) return [...CITIES];
  return cityFuse.search(trimmed).map((r) => r.item);
}

const localityFuseCache = new Map<string, Fuse<LocalityDefinition>>();

export function searchLocalities(cityInput: string, query: string): LocalityDefinition[] {
  const city = resolveCity(cityInput);
  if (!city) return [];
  const trimmed = query.trim();
  if (!trimmed) return city.localities;

  let fuse = localityFuseCache.get(city.id);
  if (!fuse) {
    fuse = new Fuse(city.localities, {
      keys: ['name', 'aliases', 'districts'],
      threshold: 0.35,
      ignoreLocation: true,
    });
    localityFuseCache.set(city.id, fuse);
  }
  return fuse.search(trimmed).map((r) => r.item);
}

/**
 * Returns GeoJSON [lng, lat] coordinates for a user's primary public locality.
 * Returns null if city or localities cannot be resolved.
 */
export function getPrimaryGeoCoordinates(
  cityInput?: string | null,
  localities?: readonly string[] | null
): [number, number] | null {
  if (!cityInput || !localities?.length) return null;
  for (const locName of localities) {
    const loc = resolveLocality(cityInput, locName);
    if (loc) return [loc.lng, loc.lat];
  }
  return null;
}

export function getCentroidForLocalities(
  cityInput: string,
  localities?: readonly string[] | null
): LatLng | null {
  if (!localities?.length) return null;
  const resolved = localities
    .map((l) => resolveLocality(cityInput, l))
    .filter((l): l is LocalityDefinition => Boolean(l));
  if (resolved.length === 0) return null;

  const lat = resolved.reduce((acc, l) => acc + l.lat, 0) / resolved.length;
  const lng = resolved.reduce((acc, l) => acc + l.lng, 0) / resolved.length;
  return { lat, lng };
}

export interface NeighbourhoodParticipantInput {
  preferredLocalities?: readonly string[];
  workplaceLocality?: string;
  maxPreferredDistanceKm?: number;
}

export interface SharedNeighbourhoodRecommendation {
  localityId: string;
  name: string;
  lat: number;
  lng: number;
  distanceAKm: number | null;
  distanceBKm: number | null;
  maxDistanceKm: number | null;
  combinedDistanceKm: number | null;
  imbalanceKm: number | null;
  sharedShortlist: boolean;
  withinBothLimits: boolean;
  reasons: string[];
  googleMapsUrl: string;
}

export function recommendSharedNeighbourhoods(
  cityInput: string,
  participantA: NeighbourhoodParticipantInput,
  participantB: NeighbourhoodParticipantInput,
  limit = 5
): SharedNeighbourhoodRecommendation[] {
  const city = resolveCity(cityInput);
  if (!city) return [];

  const anchorA =
    (participantA.workplaceLocality
      ? resolveLocality(city.name, participantA.workplaceLocality)
      : undefined) ?? getCentroidForLocalities(city.name, participantA.preferredLocalities);

  const anchorB =
    (participantB.workplaceLocality
      ? resolveLocality(city.name, participantB.workplaceLocality)
      : undefined) ?? getCentroidForLocalities(city.name, participantB.preferredLocalities);

  const setA = new Set(
    (participantA.preferredLocalities ?? [])
      .map((l) => resolveLocality(city.name, l)?.id)
      .filter(Boolean)
  );
  const setB = new Set(
    (participantB.preferredLocalities ?? [])
      .map((l) => resolveLocality(city.name, l)?.id)
      .filter(Boolean)
  );

  const scored = city.localities.map((loc) => {
    const point = { lat: loc.lat, lng: loc.lng };
    const distanceAKm = anchorA ? haversineKm(anchorA, point) : null;
    const distanceBKm = anchorB ? haversineKm(anchorB, point) : null;

    const maxDistanceKm =
      distanceAKm !== null && distanceBKm !== null
        ? Math.max(distanceAKm, distanceBKm)
        : (distanceAKm ?? distanceBKm);
    const combinedDistanceKm =
      distanceAKm !== null && distanceBKm !== null
        ? Math.round((distanceAKm + distanceBKm) * 10) / 10
        : (distanceAKm ?? distanceBKm);
    const imbalanceKm =
      distanceAKm !== null && distanceBKm !== null
        ? Math.round(Math.abs(distanceAKm - distanceBKm) * 10) / 10
        : null;

    const sharedShortlist = setA.has(loc.id) && setB.has(loc.id);
    const eitherShortlisted = setA.has(loc.id) || setB.has(loc.id);

    const withinA =
      distanceAKm === null ||
      participantA.maxPreferredDistanceKm === undefined ||
      distanceAKm <= participantA.maxPreferredDistanceKm;
    const withinB =
      distanceBKm === null ||
      participantB.maxPreferredDistanceKm === undefined ||
      distanceBKm <= participantB.maxPreferredDistanceKm;
    const withinBothLimits = withinA && withinB;

    const reasons: string[] = [];
    if (sharedShortlist) reasons.push('Both of you shortlisted this area.');
    else if (eitherShortlisted) reasons.push('Shortlisted by one of you.');

    if (withinBothLimits && (participantA.maxPreferredDistanceKm || participantB.maxPreferredDistanceKm)) {
      reasons.push('Within both preferred aerial distance limits.');
    }
    if (imbalanceKm !== null && imbalanceKm <= 3 && maxDistanceKm !== null) {
      reasons.push(
        `Balanced approximate aerial distance (~${distanceAKm} km and ~${distanceBKm} km).`
      );
    } else if (distanceAKm !== null && distanceBKm !== null) {
      reasons.push(`Approximate aerial distances: ~${distanceAKm} km and ~${distanceBKm} km.`);
    }
    if (loc.districts?.length) {
      reasons.push(`Near ${loc.districts.join(', ')}.`);
    }

    // Lower penalty = better rank
    let rankScore = 0;
    if (sharedShortlist) rankScore -= 25;
    else if (eitherShortlisted) rankScore -= 8;
    if (withinBothLimits) rankScore -= 15;
    if (maxDistanceKm !== null) rankScore += maxDistanceKm * 1.4;
    if (imbalanceKm !== null) rankScore += imbalanceKm * 1.2;
    if (combinedDistanceKm !== null) rankScore += combinedDistanceKm * 0.4;

    return {
      rankScore,
      item: {
        localityId: loc.id,
        name: loc.name,
        lat: loc.lat,
        lng: loc.lng,
        distanceAKm,
        distanceBKm,
        maxDistanceKm,
        combinedDistanceKm,
        imbalanceKm,
        sharedShortlist,
        withinBothLimits,
        reasons,
        googleMapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${loc.lat},${loc.lng}`,
      },
    };
  });

  return scored
    .sort((a, b) => a.rankScore - b.rankScore)
    .slice(0, limit)
    .map((s) => s.item);
}

