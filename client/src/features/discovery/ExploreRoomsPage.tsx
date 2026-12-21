import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { resolveCity, type CompatibilityResult } from '@vibelease/shared';
import { Building2, Calendar, Eye, Map as MapIcon, MapPin, Wallet } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { apiRequest } from '../../lib/api';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { CityAutocomplete } from '../../components/LocationAutocomplete';
import { NeighbourhoodMap } from '../../components/NeighbourhoodMap';

interface RoomItem {
  profile: {
    id: string;
    basic: { firstName: string; age: number; occupation: string; bio: string; photoUrl?: string };
    accommodation: {
      city: string;
      preferredLocalities: string[];
      budgetMin: number;
      budgetMax: number;
      maxDeposit?: number;
      maintenance?: number;
      propertyType?: string;
      availableRooms?: number;
      occupancy?: number;
      moveInDate: string;
      furnishing: string;
    };
  };
  compatibility: CompatibilityResult;
  approximateDistanceKm: number | null;
}

export function ExploreRoomsPage() {
  const { user } = useAuth();
  const [city, setCity] = useState(user?.accommodation?.city || 'Pune');
  const [showMap, setShowMap] = useState(false);

  const { data, isLoading } = useQuery<{
    neighbourhoodCounts: Record<string, number>;
    items: RoomItem[];
  }>({
    queryKey: ['explore-rooms', city],
    queryFn: () =>
      apiRequest<{ neighbourhoodCounts: Record<string, number>; items: RoomItem[] }>(
        `/api/discovery?city=${encodeURIComponent(city)}&intent=looking_for_flatmate`
      ),
  });

  const items = data?.items ?? [];
  const cityDef = resolveCity(city);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-2">
          <h1 className="font-serif text-2xl sm:text-3xl text-charcoal">
            Explore Available Rooms in {city}
          </h1>
          <p className="text-sm text-muted">
            Real rooms offered by existing flatmates seeking a co-resident.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="w-56">
            <CityAutocomplete value={city} onChange={setCity} />
          </div>
          <button
            type="button"
            onClick={() => setShowMap((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium ${
              showMap ? 'border-forest bg-forest-soft text-forest' : 'border-border bg-surface'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            {showMap ? 'Hide Map' : 'Show Map'}
          </button>
        </div>
      </div>

      {showMap && cityDef && (
        <NeighbourhoodMap
          city={city}
          markers={cityDef.localities.map((l) => ({
            id: l.id,
            name: l.name,
            lat: l.lat,
            lng: l.lng,
            count: data?.neighbourhoodCounts?.[l.name] ?? 0,
          }))}
          heightClass="h-[340px]"
        />
      )}

      {isLoading && <div className="p-10 text-center text-sm text-muted">Loading rooms...</div>}

      {!isLoading && items.length === 0 && (
        <div className="bg-surface border border-border rounded-xl p-10 text-center space-y-3">
          <Building2 className="w-6 h-6 text-muted mx-auto" />
          <h2 className="font-serif text-xl text-charcoal">No rooms listed in {city} right now</h2>
          <p className="text-sm text-muted max-w-md mx-auto">
            Switch cities above or explore all flatmates in Discover to find someone to search
            together with.
          </p>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-5">
        {items.map(({ profile, compatibility, approximateDistanceKm }) => (
          <article
            key={profile.id}
            className="bg-surface border border-border rounded-xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <ProfileAvatar
                    name={profile.basic.firstName}
                    photoUrl={profile.basic.photoUrl}
                  />
                  <div>
                    <h2 className="font-serif text-xl text-charcoal">
                      {profile.accommodation.propertyType || 'Shared Flat'} in{' '}
                      {profile.accommodation.preferredLocalities[0] || city}
                    </h2>
                    <p className="text-xs text-muted">
                      Hosted by {profile.basic.firstName}, {profile.basic.age} ·{' '}
                      {profile.basic.occupation}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-forest tabular-nums shrink-0">
                  {compatibility.overallScore}% fit
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 py-2.5 border-y border-border text-xs">
                <div className="flex items-center gap-1.5 text-charcoal">
                  <Wallet className="w-3.5 h-3.5 text-forest" />
                  <span>
                    ₹{profile.accommodation.budgetMin.toLocaleString('en-IN')}–₹
                    {profile.accommodation.budgetMax.toLocaleString('en-IN')}/mo
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-charcoal">
                  <Calendar className="w-3.5 h-3.5 text-forest" />
                  <span>Available {profile.accommodation.moveInDate}</span>
                </div>
                <div className="flex items-center gap-1.5 text-muted">
                  <MapPin className="w-3.5 h-3.5 text-forest" />
                  <span>
                    {profile.accommodation.preferredLocalities.join(', ')}
                    {approximateDistanceKm !== null ? ` (~${approximateDistanceKm} km)` : ''}
                  </span>
                </div>
                <div className="text-muted capitalize">
                  {profile.accommodation.furnishing.replace('_', ' ')}
                  {profile.accommodation.maxDeposit
                    ? ` · Dep ₹${profile.accommodation.maxDeposit.toLocaleString('en-IN')}`
                    : ''}
                </div>
              </div>

              <p className="text-xs text-charcoal leading-relaxed">{profile.basic.bio}</p>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-border">
              <span className="text-[11px] text-muted">
                {profile.accommodation.availableRooms
                  ? `${profile.accommodation.availableRooms} room available`
                  : 'Private room'}
              </span>
              <Link
                to={`/profiles/${profile.id}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-forest text-white text-xs font-medium hover:bg-forest-dark"
              >
                <Eye className="w-3.5 h-3.5" />
                View room &amp; flatmate
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

