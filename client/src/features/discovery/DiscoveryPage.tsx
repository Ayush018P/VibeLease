import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ACCOMMODATION_INTENTS,
  LIFESTYLE_DIMENSIONS,
  LIFESTYLE_OPTION_LABELS,
  RADIUS_OPTIONS_KM,
  resolveCity,
  type CompatibilityResult,
} from '@vibelease/shared';
import {
  Bookmark,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  GitCompare,
  List,
  Map as MapIcon,
  MapPin,
  SlidersHorizontal,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { apiRequest } from '../../lib/api';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { CityAutocomplete, LocalityAutocomplete } from '../../components/LocationAutocomplete';
import { NeighbourhoodMap, type MapMarkerItem } from '../../components/NeighbourhoodMap';

interface CandidateProfile {
  id: string;
  isDemo: boolean;
  basic: {
    firstName: string;
    age: number;
    occupation: string;
    bio: string;
    photoUrl?: string;
    prompts?: { question: string; answer: string }[];
  };
  accommodation: {
    intent: string;
    city: string;
    preferredLocalities: string[];
    budgetMin: number;
    budgetMax: number;
    maxDeposit?: number;
    propertyType?: string;
    moveInDate: string;
    expectedStayMonths: number;
    furnishing: string;
  };
  publicLocalityCenter: { name: string; lat: number; lng: number } | null;
  lifestyleSummary: Record<string, string>;
}

interface DiscoveryItem {
  profile: CandidateProfile;
  compatibility: CompatibilityResult;
  approximateDistanceKm: number | null;
}

interface DiscoveryResponse {
  city: { id: string; name: string } | null;
  neighbourhoodCounts: Record<string, number>;
  items: DiscoveryItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

const INTENT_SHORT: Record<string, string> = {
  looking_for_flatmate: 'Has a flat · Seeking flatmate',
  looking_for_room: 'Seeking an available room',
  search_together: 'Find a flat together',
};

export function DiscoveryPage() {
  const { user, refreshUser } = useAuth();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [openSection, setOpenSection] = useState<'location' | 'budget' | 'lifestyle'>('location');

  const [city, setCity] = useState(
    (user?.savedFilters?.city as string) || user?.accommodation?.city || 'Pune'
  );
  const [locality, setLocality] = useState((user?.savedFilters?.locality as string) || '');
  const [radiusKm, setRadiusKm] = useState<string>(
    user?.savedFilters?.radiusKm ? String(user.savedFilters.radiusKm) : ''
  );
  const [budgetMax, setBudgetMax] = useState((user?.savedFilters?.budgetMax as string) || '');
  const [moveInBefore, setMoveInBefore] = useState('');
  const [intent, setIntent] = useState((user?.savedFilters?.intent as string) || '');
  const [occupancy, setOccupancy] = useState('');
  const [dietary, setDietary] = useState((user?.savedFilters?.dietary as string) || '');
  const [smoking, setSmoking] = useState((user?.savedFilters?.smoking as string) || '');
  const [alcohol, setAlcohol] = useState('');
  const [pets, setPets] = useState('');
  const [workArrangement, setWorkArrangement] = useState('');
  const [sleepSchedule, setSleepSchedule] = useState('');
  const [cleanliness, setCleanliness] = useState('');
  const [guestFrequency, setGuestFrequency] = useState('');
  const [areaCenter, setAreaCenter] = useState<{ lat: number; lng: number } | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [matchBanner, setMatchBanner] = useState<{ matchId: string; name: string } | null>(null);

  const queryParams = new URLSearchParams();
  if (city) queryParams.set('city', city);
  if (locality) queryParams.set('locality', locality);
  if (radiusKm) queryParams.set('radiusKm', radiusKm);
  if (budgetMax) queryParams.set('budgetMax', budgetMax);
  if (moveInBefore) queryParams.set('moveInBefore', moveInBefore);
  if (intent) queryParams.set('intent', intent);
  if (occupancy) queryParams.set('occupancy', occupancy);
  if (dietary) queryParams.set('dietary', dietary);
  if (smoking) queryParams.set('smoking', smoking);
  if (alcohol) queryParams.set('alcohol', alcohol);
  if (pets) queryParams.set('pets', pets);
  if (workArrangement) queryParams.set('workArrangement', workArrangement);
  if (sleepSchedule) queryParams.set('sleepSchedule', sleepSchedule);
  if (cleanliness) queryParams.set('cleanliness', cleanliness);
  if (guestFrequency) queryParams.set('guestFrequency', guestFrequency);
  if (areaCenter) {
    queryParams.set('centerLat', String(areaCenter.lat));
    queryParams.set('centerLng', String(areaCenter.lng));
  }

  const activeFilterCount = [
    locality,
    radiusKm,
    budgetMax,
    moveInBefore,
    intent,
    occupancy,
    dietary,
    smoking,
    alcohol,
    pets,
    workArrangement,
    sleepSchedule,
    cleanliness,
    guestFrequency,
    areaCenter ? 'area' : '',
  ].filter(Boolean).length;

  const { data, isLoading, isError } = useQuery<DiscoveryResponse>({
    queryKey: [
      'discovery',
      city,
      locality,
      radiusKm,
      budgetMax,
      moveInBefore,
      intent,
      occupancy,
      dietary,
      smoking,
      alcohol,
      pets,
      workArrangement,
      sleepSchedule,
      cleanliness,
      guestFrequency,
      areaCenter,
    ],
    queryFn: () => apiRequest<DiscoveryResponse>(`/api/discovery?${queryParams.toString()}`),
  });

  const items = data?.items ?? [];
  const currentItem = items[activeIndex];

  useEffect(() => {
    setActiveIndex(0);
  }, [
    city,
    locality,
    radiusKm,
    budgetMax,
    moveInBefore,
    intent,
    occupancy,
    dietary,
    smoking,
    alcohol,
    pets,
    workArrangement,
    sleepSchedule,
    cleanliness,
    guestFrequency,
    areaCenter,
  ]);

  useEffect(() => {
    if (activeIndex >= items.length && items.length > 0) {
      setActiveIndex(items.length - 1);
    }
  }, [items.length, activeIndex]);

  useEffect(() => {
    if (!currentItem) return;
    apiRequest('/api/users/me/recently-viewed', {
      method: 'POST',
      body: JSON.stringify({ targetUserId: currentItem.profile.id }),
    }).catch(() => {});
  }, [currentItem?.profile.id]);

  const interactMutation = useMutation({
    mutationFn: ({
      targetUserId,
      action,
    }: {
      targetUserId: string;
      action: 'connect' | 'pass';
      name: string;
    }) =>
      apiRequest<{ matched: boolean; matchId: string | null }>('/api/matches/interact', {
        method: 'POST',
        body: JSON.stringify({ targetUserId, action }),
      }),
    onSuccess: (res, variables) => {
      if (res.matched && res.matchId) {
        setMatchBanner({ matchId: res.matchId, name: variables.name });
      }
      void queryClient.invalidateQueries({ queryKey: ['discovery'] });
      void queryClient.invalidateQueries({ queryKey: ['matches'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const saveProfileMutation = useMutation({
    mutationFn: (targetUserId: string) =>
      apiRequest('/api/users/me/save-profile', {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      }),
    onSuccess: () => void refreshUser(),
  });

  const saveFiltersMutation = useMutation({
    mutationFn: () =>
      apiRequest('/api/users/me/preferences', {
        method: 'PUT',
        body: JSON.stringify({
          savedFilters: {
            city,
            locality,
            radiusKm: radiusKm ? Number(radiusKm) : null,
            budgetMax,
            intent,
            smoking,
            dietary,
          },
        }),
      }),
    onSuccess: () => void refreshUser(),
  });

  const clearAllFilters = () => {
    setLocality('');
    setRadiusKm('');
    setBudgetMax('');
    setMoveInBefore('');
    setIntent('');
    setOccupancy('');
    setDietary('');
    setSmoking('');
    setAlcohol('');
    setPets('');
    setWorkArrangement('');
    setSleepSchedule('');
    setCleanliness('');
    setGuestFrequency('');
    setAreaCenter(null);
  };

  const cityDef = resolveCity(city);
  const mapMarkers: MapMarkerItem[] = (cityDef?.localities ?? []).map((loc) => ({
    id: loc.id,
    name: loc.name,
    lat: loc.lat,
    lng: loc.lng,
    count: data?.neighbourhoodCounts?.[loc.name] ?? 0,
  }));

  const isSaved = Boolean(currentItem && user?.savedProfiles?.includes(currentItem.profile.id));

  const FilterPanelContent = (
    <div className="space-y-4 text-xs">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div>
          <h2 className="font-semibold text-sm text-charcoal">Filters</h2>
          <p className="text-[11px] text-muted">
            {items.length} result{items.length === 1 ? '' : 's'}
            {activeFilterCount > 0 ? ` · ${activeFilterCount} active` : ''}
          </p>
        </div>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-xs font-medium text-terracotta-dark hover:underline"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Location Section */}
      <div className="border-b border-border pb-3 space-y-2.5">
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'location' ? 'budget' : 'location')}
          className="w-full flex items-center justify-between font-semibold text-charcoal"
        >
          <span>City &amp; Location</span>
          {openSection === 'location' ? (
            <ChevronUp className="w-3.5 h-3.5 text-muted" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-muted" />
          )}
        </button>
        {openSection === 'location' && (
          <div className="space-y-2.5 pt-1">
            <div>
              <label className="block text-[11px] text-muted mb-1">City</label>
              <CityAutocomplete
                value={city}
                onChange={(c) => {
                  setCity(c);
                  setLocality('');
                  setAreaCenter(null);
                }}
              />
            </div>
            <div>
              <label className="block text-[11px] text-muted mb-1">Localities</label>
              <LocalityAutocomplete
                city={city}
                selected={locality ? [locality] : []}
                max={1}
                onToggle={(loc) => setLocality((prev) => (prev === loc ? '' : loc))}
              />
            </div>
            <div>
              <label className="block text-[11px] text-muted mb-1">Distance radius</label>
              <select
                value={radiusKm}
                onChange={(e) => setRadiusKm(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
              >
                <option value="">Anywhere in {city}</option>
                {RADIUS_OPTIONS_KM.map((km) => (
                  <option key={km} value={km}>
                    Within {km} km (aerial)
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Budget & Housing Section */}
      <div className="border-b border-border pb-3 space-y-2.5">
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'budget' ? 'lifestyle' : 'budget')}
          className="w-full flex items-center justify-between font-semibold text-charcoal"
        >
          <span>Budget &amp; Housing</span>
          {openSection === 'budget' ? (
            <ChevronUp className="w-3.5 h-3.5 text-muted" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-muted" />
          )}
        </button>
        {openSection === 'budget' && (
          <div className="space-y-2.5 pt-1">
            <div>
              <label className="block text-[11px] text-muted mb-1">Max monthly budget (INR)</label>
              <input
                type="number"
                step={1000}
                placeholder="e.g. 22000"
                value={budgetMax}
                onChange={(e) => setBudgetMax(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-muted mb-1">Move-in before</label>
              <input
                type="date"
                value={moveInBefore}
                onChange={(e) => setMoveInBefore(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-muted mb-1">Housing intention</label>
              <select
                value={intent}
                onChange={(e) => setIntent(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
              >
                <option value="">Any intention</option>
                {ACCOMMODATION_INTENTS.map((i) => (
                  <option key={i} value={i}>
                    {INTENT_SHORT[i] ?? i}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-muted mb-1">Occupancy</label>
              <select
                value={occupancy}
                onChange={(e) => setOccupancy(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
              >
                <option value="">Any occupancy</option>
                <option value="2">2 flatmates</option>
                <option value="3">3 flatmates</option>
                <option value="4">4+ flatmates</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Lifestyle Section */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'lifestyle' ? 'location' : 'lifestyle')}
          className="w-full flex items-center justify-between font-semibold text-charcoal"
        >
          <span>Lifestyle &amp; Habits</span>
          {openSection === 'lifestyle' ? (
            <ChevronUp className="w-3.5 h-3.5 text-muted" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-muted" />
          )}
        </button>
        {openSection === 'lifestyle' && (
          <div className="space-y-2 pt-1">
            {(
              [
                ['Food', dietary, setDietary, LIFESTYLE_DIMENSIONS.dietary],
                ['Smoking', smoking, setSmoking, LIFESTYLE_DIMENSIONS.smoking],
                ['Drinking', alcohol, setAlcohol, LIFESTYLE_DIMENSIONS.alcohol],
                ['Pets', pets, setPets, LIFESTYLE_DIMENSIONS.pets],
                ['Work', workArrangement, setWorkArrangement, LIFESTYLE_DIMENSIONS.workArrangement],
                ['Sleep', sleepSchedule, setSleepSchedule, LIFESTYLE_DIMENSIONS.sleepSchedule],
                ['Cleanliness', cleanliness, setCleanliness, LIFESTYLE_DIMENSIONS.cleanliness],
                ['Guests', guestFrequency, setGuestFrequency, LIFESTYLE_DIMENSIONS.guestFrequency],
              ] as const
            ).map(([label, val, setter, opts]) => (
              <div key={label}>
                <label className="block text-[11px] text-muted mb-0.5">{label}</label>
                <select
                  value={val}
                  onChange={(e) => setter(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-surface text-xs"
                >
                  <option value="">Any</option>
                  {opts.map((o) => (
                    <option key={o} value={o}>
                      {LIFESTYLE_OPTION_LABELS[o] ?? o}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="pt-2 flex gap-2">
        <button
          type="button"
          onClick={() => {
            saveFiltersMutation.mutate();
            setMobileFiltersOpen(false);
          }}
          className="flex-1 py-2 rounded-lg bg-forest text-white font-medium hover:bg-forest-dark transition-colors"
        >
          {saveFiltersMutation.isSuccess ? 'Preferences Saved' : 'Apply & Save'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Compact Discovery Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-[28px] text-charcoal tracking-tight">
            Discover in {city}
          </h1>
          <p className="text-xs text-muted">
            {items.length} compatible profile{items.length === 1 ? '' : 's'}
            {currentItem?.approximateDistanceKm !== null && currentItem?.approximateDistanceKm !== undefined
              ? ` · ~${currentItem.approximateDistanceKm} km aerial`
              : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-surface p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium ${
                viewMode === 'list' ? 'bg-forest text-white' : 'text-muted hover:text-charcoal'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Feed
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium ${
                viewMode === 'map' ? 'bg-forest text-white' : 'text-muted hover:text-charcoal'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              Map
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="xl:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border bg-surface text-xs font-medium"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>
        </div>
      </div>

      {matchBanner && (
        <div className="bg-forest text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium">
            Mutual match with {matchBanner.name}. Start a conversation or plan your shared
            neighbourhood.
          </p>
          <Link
            to={`/matches/${matchBanner.matchId}`}
            className="px-3.5 py-1.5 rounded-lg bg-white text-forest text-xs font-semibold hover:bg-sand"
          >
            Open Workspace
          </Link>
        </div>
      )}

      {/* 3-Region Desktop Composition: Central Feed + Right Filter Rail */}
      <div className="grid xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-4">
          {viewMode === 'map' ? (
            <NeighbourhoodMap
              city={city}
              markers={mapMarkers}
              selectedLocality={locality || currentItem?.profile.accommodation.preferredLocalities?.[0]}
              onSelectLocality={(loc) => setLocality(loc)}
              onSearchArea={(c) => {
                setAreaCenter(c);
                if (!radiusKm) setRadiusKm('10');
              }}
              onReset={clearAllFilters}
              heightClass="h-[460px] lg:h-[560px]"
            />
          ) : (
            <>
              {isLoading && (
                <div className="bg-surface border border-border rounded-xl p-12 text-center text-sm text-muted">
                  Loading compatible flatmates in {city}...
                </div>
              )}

              {isError && (
                <div className="bg-terracotta-soft border border-terracotta/30 rounded-xl p-6 text-sm text-terracotta-dark">
                  Unable to load discovery profiles right now.
                </div>
              )}

              {!isLoading && !isError && items.length === 0 && (
                <div className="bg-surface border border-border rounded-xl p-10 text-center space-y-3">
                  <h2 className="font-serif text-xl text-charcoal">
                    No matching profiles in {city}
                  </h2>
                  <p className="text-sm text-muted max-w-md mx-auto">
                    Try expanding your radius, switching cities, or clearing active filters.
                  </p>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="px-4 py-2 rounded-lg border border-border text-xs font-medium hover:bg-sand"
                    >
                      Clear all filters
                    </button>
                  )}
                </div>
              )}

              {currentItem && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>
                      Profile {activeIndex + 1} of {items.length}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={activeIndex === 0}
                        onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                        className="p-1.5 rounded-lg border border-border bg-surface disabled:opacity-40 hover:bg-sand"
                        aria-label="Previous profile"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={activeIndex >= items.length - 1}
                        onClick={() => setActiveIndex((i) => Math.min(items.length - 1, i + 1))}
                        className="p-1.5 rounded-lg border border-border bg-surface disabled:opacity-40 hover:bg-sand"
                        aria-label="Next profile"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <article className="bg-surface border border-border rounded-xl overflow-hidden">
                    <div className="p-5 sm:p-7 space-y-5">
                      <ProfileAvatar
                        name={currentItem.profile.basic.firstName}
                        photoUrl={currentItem.profile.basic.photoUrl}
                        size="hero"
                      />

                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-baseline gap-2.5">
                            <h2 className="font-serif text-2xl sm:text-3xl text-charcoal">
                              {currentItem.profile.basic.firstName},{' '}
                              {currentItem.profile.basic.age}
                            </h2>
                            <span className="text-xs font-semibold text-forest tabular-nums">
                              {currentItem.compatibility.overallScore}% fit
                            </span>
                          </div>
                          <p className="text-sm text-muted">
                            {currentItem.profile.basic.occupation}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <Link
                            to={`/profiles/${currentItem.profile.id}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-medium text-charcoal hover:bg-sand"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Full profile
                          </Link>
                          <button
                            type="button"
                            onClick={() => saveProfileMutation.mutate(currentItem.profile.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium ${
                              isSaved
                                ? 'border-forest bg-forest-soft text-forest'
                                : 'border-border text-muted hover:text-charcoal'
                            }`}
                          >
                            <Bookmark className="w-3.5 h-3.5" />
                            {isSaved ? 'Saved' : 'Save'}
                          </button>
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-3 gap-3 py-3 border-y border-border text-xs">
                        <div className="flex items-center gap-2 text-charcoal">
                          <MapPin className="w-4 h-4 text-forest shrink-0" />
                          <span className="truncate">
                            {currentItem.profile.accommodation.preferredLocalities.join(', ')}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-charcoal">
                          <Wallet className="w-4 h-4 text-forest shrink-0" />
                          <span>
                            ₹{currentItem.profile.accommodation.budgetMin.toLocaleString('en-IN')}–₹
                            {currentItem.profile.accommodation.budgetMax.toLocaleString('en-IN')}/mo
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-charcoal">
                          <Calendar className="w-4 h-4 text-forest shrink-0" />
                          <span>
                            {currentItem.profile.accommodation.moveInDate} ·{' '}
                            {INTENT_SHORT[currentItem.profile.accommodation.intent] ??
                              currentItem.profile.accommodation.intent}
                          </span>
                        </div>
                      </div>

                      <p className="text-sm text-charcoal leading-relaxed">
                        {currentItem.profile.basic.bio}
                      </p>

                      {/* Progressive disclosure: top shared ground & discussion topics */}
                      <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-border text-xs">
                        <div>
                          <p className="font-semibold text-forest mb-1.5">Why you align</p>
                          <ul className="space-y-1 text-charcoal">
                            {currentItem.compatibility.sharedPreferences.slice(0, 3).map((s) => (
                              <li key={s}>· {s}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="font-semibold text-terracotta-dark mb-1.5">
                            Topics to discuss
                          </p>
                          <ul className="space-y-1 text-muted">
                            {currentItem.compatibility.differencesToDiscuss.length > 0 ? (
                              currentItem.compatibility.differencesToDiscuss
                                .slice(0, 3)
                                .map((d) => <li key={d}>· {d}</li>)
                            ) : (
                              <li>· No notable differences surfaced</li>
                            )}
                          </ul>
                        </div>
                      </div>

                      {/* Primary Action Bar */}
                      <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-border">
                        <button
                          type="button"
                          disabled={interactMutation.isPending}
                          onClick={() =>
                            interactMutation.mutate({
                              targetUserId: currentItem.profile.id,
                              action: 'pass',
                              name: currentItem.profile.basic.firstName,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-border text-sm font-medium text-charcoal hover:bg-sand"
                        >
                          <X className="w-4 h-4" />
                          Pass
                        </button>
                        <button
                          type="button"
                          disabled={interactMutation.isPending}
                          onClick={() =>
                            interactMutation.mutate({
                              targetUserId: currentItem.profile.id,
                              action: 'connect',
                              name: currentItem.profile.basic.firstName,
                            })
                          }
                          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-forest text-white text-sm font-medium hover:bg-forest-dark"
                        >
                          <Check className="w-4 h-4" />
                          Connect
                        </button>
                        {(user?.savedProfiles?.length ?? 0) >= 1 && (
                          <Link
                            to="/compare"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-border text-xs font-medium text-muted hover:text-charcoal ml-auto"
                          >
                            <GitCompare className="w-3.5 h-3.5" />
                            Compare saved
                          </Link>
                        )}
                      </div>
                    </div>
                  </article>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right Contextual Filters Rail (Desktop xl+) */}
        <aside className="hidden xl:block xl:col-span-4 bg-surface border border-border rounded-xl p-5 sticky top-20">
          {FilterPanelContent}
        </aside>
      </div>

      {/* Mobile Bottom-Sheet Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="xl:hidden fixed inset-0 z-50 bg-charcoal/40 flex items-end">
          <div className="w-full max-h-[85vh] overflow-y-auto bg-surface rounded-t-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Refine Discovery</span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1.5 rounded-lg border border-border"
                aria-label="Close filters"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {FilterPanelContent}
          </div>
        </div>
      )}
    </div>
  );
}
