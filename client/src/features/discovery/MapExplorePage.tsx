import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { resolveCity, type CompatibilityResult } from '@vibelease/shared';
import { ChevronUp, ChevronDown, Eye } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { apiRequest } from '../../lib/api';
import { CityAutocomplete } from '../../components/LocationAutocomplete';
import { NeighbourhoodMap } from '../../components/NeighbourhoodMap';
import { ProfileAvatar } from '../../components/ProfileAvatar';

interface MapCandidate {
  profile: {
    id: string;
    basic: { firstName: string; age: number; occupation: string; photoUrl?: string };
    accommodation: {
      city: string;
      preferredLocalities: string[];
      budgetMin: number;
      budgetMax: number;
    };
  };
  compatibility: CompatibilityResult;
  approximateDistanceKm: number | null;
}

export function MapExplorePage() {
  const { user } = useAuth();
  const [city, setCity] = useState(user?.accommodation?.city || 'Pune');
  const [selectedLocality, setSelectedLocality] = useState('');
  const [areaCenter, setAreaCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(true);

  const params = new URLSearchParams({ city });
  if (selectedLocality) params.set('locality', selectedLocality);
  if (areaCenter) {
    params.set('centerLat', String(areaCenter.lat));
    params.set('centerLng', String(areaCenter.lng));
    params.set('radiusKm', '10');
  }

  const { data } = useQuery<{
    neighbourhoodCounts: Record<string, number>;
    items: MapCandidate[];
  }>({
    queryKey: ['map-explore', city, selectedLocality, areaCenter],
    queryFn: () =>
      apiRequest<{ neighbourhoodCounts: Record<string, number>; items: MapCandidate[] }>(
        `/api/discovery?${params.toString()}`
      ),
  });

  const cityDef = resolveCity(city);
  const items = data?.items ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl text-charcoal">Map Discovery · {city}</h1>
          <p className="text-xs text-muted">
            Select any neighbourhood marker to filter profiles in that area.
          </p>
        </div>
        <div className="w-60">
          <CityAutocomplete
            value={city}
            onChange={(c) => {
              setCity(c);
              setSelectedLocality('');
              setAreaCenter(null);
            }}
          />
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7">
          {cityDef && (
            <NeighbourhoodMap
              city={city}
              markers={cityDef.localities.map((l) => ({
                id: l.id,
                name: l.name,
                lat: l.lat,
                lng: l.lng,
                count: data?.neighbourhoodCounts?.[l.name] ?? 0,
              }))}
              selectedLocality={selectedLocality}
              onSelectLocality={(loc) => setSelectedLocality(loc)}
              onSearchArea={(c) => setAreaCenter(c)}
              onReset={() => {
                setSelectedLocality('');
                setAreaCenter(null);
              }}
              heightClass="h-[420px] lg:h-[600px]"
            />
          )}
        </div>

        {/* Desktop Results List & Mobile Expandable Results Sheet */}
        <div className="lg:col-span-5 bg-surface border border-border rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setSheetOpen((o) => !o)}
            className="w-full px-4 py-3 border-b border-border flex items-center justify-between text-xs font-semibold text-charcoal lg:cursor-default"
          >
            <span>
              {items.length} profile{items.length === 1 ? '' : 's'}
              {selectedLocality ? ` in ${selectedLocality}` : ''}
            </span>
            <span className="lg:hidden">
              {sheetOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </span>
          </button>

          {sheetOpen && (
            <div className="max-h-[540px] overflow-y-auto divide-y divide-border">
              {items.length === 0 ? (
                <p className="p-6 text-xs text-muted text-center">
                  No profiles match this neighbourhood filter. Click Reset on the map to see all{' '}
                  {city} profiles.
                </p>
              ) : (
                items.map(({ profile, compatibility, approximateDistanceKm }) => (
                  <div key={profile.id} className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ProfileAvatar
                        name={profile.basic.firstName}
                        photoUrl={profile.basic.photoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-charcoal truncate">
                          {profile.basic.firstName}, {profile.basic.age} ·{' '}
                          <span className="text-forest">{compatibility.overallScore}%</span>
                        </p>
                        <p className="text-xs text-muted truncate">
                          {profile.accommodation.preferredLocalities.join(', ')} · ₹
                          {profile.accommodation.budgetMin.toLocaleString('en-IN')}–₹
                          {profile.accommodation.budgetMax.toLocaleString('en-IN')}
                          {approximateDistanceKm !== null ? ` · ~${approximateDistanceKm} km` : ''}
                        </p>
                      </div>
                    </div>
                    <Link
                      to={`/profiles/${profile.id}`}
                      className="p-2 rounded-lg border border-border text-charcoal hover:bg-sand shrink-0"
                      title="View full profile"
                    >
                      <Eye className="w-4 h-4" />
                    </Link>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

