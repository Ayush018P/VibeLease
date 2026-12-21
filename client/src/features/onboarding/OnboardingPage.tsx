import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ACCOMMODATION_INTENTS,
  FURNISHING_PREFERENCES,
  IMPORTANCE_LEVELS,
  LIFESTYLE_DIMENSIONS,
  LIFESTYLE_LABELS,
  LIFESTYLE_OPTION_LABELS,
  PROFILE_PROMPTS,
  PROPERTY_TYPES,
  RADIUS_OPTIONS_KM,
  ROOM_AVAILABILITIES,
  SCENARIOS,
  accommodationSchema,
  basicProfileSchema,
  lifestyleSchema,
  resolveLocality,
  type AccommodationPreferences,
  type BasicProfile,
  type ImportanceLevel,
  type LifestyleKey,
  type LifestylePreferences,
  type ScenarioAnswers,
} from '@vibelease/shared';
import { ArrowLeft, ArrowRight, Check, Upload } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { apiRequest, ApiError } from '../../lib/api';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { CityAutocomplete, LocalityAutocomplete } from '../../components/LocationAutocomplete';

function mergeLifestyleWithDefaults(
  existing?: Partial<LifestylePreferences> | null
): LifestylePreferences {
  const result = {} as Record<
    LifestyleKey,
    { self: string; accepted: string[]; importance: ImportanceLevel }
  >;
  for (const key of Object.keys(LIFESTYLE_DIMENSIONS) as LifestyleKey[]) {
    const first = LIFESTYLE_DIMENSIONS[key][0];
    const current = existing?.[key];
    if (current && current.self && Array.isArray(current.accepted) && current.accepted.length > 0) {
      result[key] = {
        self: current.self,
        accepted: [...current.accepted],
        importance: current.importance ?? 'important',
      };
    } else {
      result[key] = { self: first, accepted: [first], importance: 'important' };
    }
  }
  return result as unknown as LifestylePreferences;
}

const INTENT_LABELS: Record<string, string> = {
  looking_for_flatmate: 'I have a flat/room and am looking for a flatmate',
  looking_for_room: 'I am looking for an available room',
  search_together: 'Looking for someone to search for a flat together',
};

const ROOM_LABELS: Record<string, string> = {
  private_room: 'Private bedroom',
  shared_room: 'Shared bedroom',
  not_applicable: 'Searching together / flexible',
};

const FURNISHING_LABELS: Record<string, string> = {
  fully_furnished: 'Fully furnished',
  semi_furnished: 'Semi-furnished',
  unfurnished: 'Unfurnished',
  any: 'Any furnishing',
};

const STEP_COPY = [
  {
    eyebrow: 'Step 1 of 4 · About You',
    title: 'First, introduce yourself',
    subtitle: 'Share your name, occupation, and a brief note on what kind of home feels right.',
  },
  {
    eyebrow: 'Step 2 of 4 · City & Housing',
    title: 'Where and how are you looking?',
    subtitle: 'Pick your target city, preferred neighbourhoods, monthly budget, and move-in timeline.',
  },
  {
    eyebrow: 'Step 3 of 4 · Daily Rhythm',
    title: 'Your habits vs. what you accept',
    subtitle: 'Define your own routine separately from what you accept in a flatmate.',
  },
  {
    eyebrow: 'Step 4 of 4 · Real House Moments',
    title: 'How would you handle shared situations?',
    subtitle: 'Your individual answers remain private and only power compatibility topics.',
  },
];

export function OnboardingPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [basic, setBasic] = useState<BasicProfile>({
    firstName: user?.basic?.firstName ?? '',
    age: user?.basic?.age ?? 24,
    occupation: user?.basic?.occupation ?? '',
    bio: user?.basic?.bio ?? '',
    photoUrl: user?.basic?.photoUrl ?? '',
    prompts: user?.basic?.prompts ?? [],
  });

  const [accommodation, setAccommodation] = useState<AccommodationPreferences>({
    intent: user?.accommodation?.intent ?? 'looking_for_room',
    city: user?.accommodation?.city ?? '',
    preferredLocalities: user?.accommodation?.preferredLocalities ?? [],
    budgetMin: user?.accommodation?.budgetMin ?? 12000,
    budgetMax: user?.accommodation?.budgetMax ?? 20000,
    maxDeposit: user?.accommodation?.maxDeposit,
    maintenance: user?.accommodation?.maintenance,
    propertyType: user?.accommodation?.propertyType,
    availableRooms: user?.accommodation?.availableRooms,
    occupancy: user?.accommodation?.occupancy,
    workplaceLocality: user?.accommodation?.workplaceLocality,
    maxPreferredDistanceKm: user?.accommodation?.maxPreferredDistanceKm,
    moveInDate: user?.accommodation?.moveInDate ?? '2026-05-01',
    expectedStayMonths: user?.accommodation?.expectedStayMonths ?? 11,
    roomAvailability: user?.accommodation?.roomAvailability ?? 'private_room',
    furnishing: user?.accommodation?.furnishing ?? 'semi_furnished',
  });

  const [lifestyle, setLifestyle] = useState<LifestylePreferences>(() =>
    mergeLifestyleWithDefaults(user?.lifestyle)
  );

  const [scenarios, setScenarios] = useState<ScenarioAnswers>(user?.scenarios ?? {});

  const handlePhotoUpload = async (file: File) => {
    setError('');
    const formData = new FormData();
    formData.append('photo', file);
    try {
      const res = await apiRequest<{ photoUrl: string }>('/api/users/me/photo', {
        method: 'POST',
        body: formData,
      });
      setBasic((prev) => ({ ...prev, photoUrl: res.photoUrl }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Photo upload failed');
    }
  };

  const handleCityChange = (nextCity: string) => {
    setAccommodation((prev) => ({
      ...prev,
      city: nextCity,
      preferredLocalities: prev.preferredLocalities.filter((l) => Boolean(resolveLocality(nextCity, l))),
      workplaceLocality:
        prev.workplaceLocality && resolveLocality(nextCity, prev.workplaceLocality)
          ? prev.workplaceLocality
          : undefined,
    }));
  };

  const toggleLocality = (loc: string) => {
    setAccommodation((prev) => {
      const exists = prev.preferredLocalities.includes(loc);
      const next = exists
        ? prev.preferredLocalities.filter((l) => l !== loc)
        : [...prev.preferredLocalities, loc].slice(0, 6);
      return { ...prev, preferredLocalities: next };
    });
  };

  const toggleAcceptedOption = (key: LifestyleKey, option: string) => {
    setLifestyle((prev) => {
      const current = prev[key];
      const exists = current.accepted.includes(option as never);
      const nextAccepted = exists
        ? current.accepted.filter((o) => o !== option)
        : [...current.accepted, option];
      return {
        ...prev,
        [key]: { ...current, accepted: nextAccepted },
      };
    });
  };

  const saveAndAdvance = async () => {
    setError('');
    try {
      if (step === 1) {
        const parsed = basicProfileSchema.parse(basic);
        setSaving(true);
        await apiRequest('/api/users/me/onboarding', {
          method: 'PUT',
          body: JSON.stringify({ basic: parsed }),
        });
        void refreshUser();
        setStep(2);
      } else if (step === 2) {
        const parsed = accommodationSchema.parse(accommodation);
        setSaving(true);
        await apiRequest('/api/users/me/onboarding', {
          method: 'PUT',
          body: JSON.stringify({ accommodation: parsed }),
        });
        void refreshUser();
        setStep(3);
      } else if (step === 3) {
        const parsed = lifestyleSchema.parse(lifestyle);
        setSaving(true);
        await apiRequest('/api/users/me/onboarding', {
          method: 'PUT',
          body: JSON.stringify({ lifestyle: parsed }),
        });
        void refreshUser();
        setStep(4);
      } else if (step === 4) {
        if (Object.keys(scenarios).length < SCENARIOS.length) {
          setError('Please answer all 10 household scenarios so compatibility scores are accurate.');
          return;
        }
        setSaving(true);
        await apiRequest('/api/users/me/onboarding', {
          method: 'PUT',
          body: JSON.stringify({ scenarios, onboardingCompleted: true }),
        });
        await refreshUser();
        navigate('/discover');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else if (err && typeof err === 'object' && 'issues' in err) {
        const issues = (err as { issues: { message: string }[] }).issues;
        setError(issues[0]?.message ?? 'Please check the highlighted fields');
      } else {
        setError('Unable to save profile');
      }
    } finally {
      setSaving(false);
    }
  };

  const currentCopy = STEP_COPY[step - 1]!;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-3">
        <div className="h-1 w-full bg-sand rounded-full overflow-hidden">
          <div
            className="h-full bg-forest transition-all duration-300"
            style={{ width: `${(step / 4) * 100}%` }}
          />
        </div>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-forest font-semibold">
              {currentCopy.eyebrow}
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl text-charcoal mt-0.5">
              {currentCopy.title}
            </h1>
            <p className="text-sm text-muted mt-0.5">{currentCopy.subtitle}</p>
          </div>
          {user?.onboardingCompleted && (
            <div className="flex gap-1.5">
              {[1, 2, 3, 4].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStep(s)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                    step === s
                      ? 'bg-forest text-white border-forest'
                      : 'bg-surface border-border text-muted hover:text-charcoal'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-surface border border-border rounded-2xl p-6 sm:p-8 space-y-6">
        {step === 1 && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <ProfileAvatar name={basic.firstName || 'V'} photoUrl={basic.photoUrl} size="lg" />
              <div className="space-y-1.5">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border text-xs font-medium cursor-pointer hover:bg-sand/60 transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  Upload profile photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handlePhotoUpload(file);
                    }}
                  />
                </label>
                <p className="text-xs text-muted">JPEG, PNG, or WebP up to 3 MB.</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">First name</label>
                <input
                  value={basic.firstName}
                  onChange={(e) => setBasic({ ...basic, firstName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border text-sm"
                  placeholder="e.g. Aarav"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">Age (18+)</label>
                <input
                  type="number"
                  min={18}
                  max={75}
                  value={basic.age}
                  onChange={(e) => setBasic({ ...basic, age: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-charcoal mb-1.5">
                Occupation or University
              </label>
              <input
                value={basic.occupation}
                onChange={(e) => setBasic({ ...basic, occupation: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-border text-sm"
                placeholder="e.g. Software Engineer in Baner or M.Des student"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-charcoal mb-1.5">
                Short introduction
              </label>
              <textarea
                rows={3}
                value={basic.bio}
                onChange={(e) => setBasic({ ...basic, bio: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-border text-sm"
                placeholder="Share your daily routine, flatmate expectations, and what kind of home environment you prefer."
              />
            </div>

            <div className="pt-3 border-t border-border space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-charcoal">
                  Optional personality prompts (up to 3)
                </label>
                <span className="text-[11px] text-muted">
                  {(basic.prompts ?? []).length} / 3 selected
                </span>
              </div>
              <div className="space-y-2.5">
                {(basic.prompts ?? []).map((item, idx) => (
                  <div key={item.question} className="p-3 rounded-xl border border-border bg-canvas/40 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-forest">{item.question}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setBasic((prev) => ({
                            ...prev,
                            prompts: (prev.prompts ?? []).filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-[11px] text-muted hover:text-charcoal"
                      >
                        Remove
                      </button>
                    </div>
                    <input
                      value={item.answer}
                      onChange={(e) =>
                        setBasic((prev) => ({
                          ...prev,
                          prompts: (prev.prompts ?? []).map((p, i) =>
                            i === idx ? { ...p, answer: e.target.value } : p
                          ),
                        }))
                      }
                      placeholder="Write a brief answer..."
                      className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                    />
                  </div>
                ))}
                {(basic.prompts ?? []).length < 3 && (
                  <select
                    value=""
                    onChange={(e) => {
                      const q = e.target.value;
                      if (!q) return;
                      setBasic((prev) => ({
                        ...prev,
                        prompts: [...(prev.prompts ?? []), { question: q, answer: '' }],
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-xs text-muted"
                  >
                    <option value="">+ Add an optional living prompt...</option>
                    {PROFILE_PROMPTS.filter(
                      (q) => !(basic.prompts ?? []).some((p) => p.question === q)
                    ).map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-medium text-charcoal mb-2">
                Accommodation intent
              </label>
              <div className="space-y-2">
                {ACCOMMODATION_INTENTS.map((intent) => (
                  <label
                    key={intent}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer text-sm transition-colors ${
                      accommodation.intent === intent
                        ? 'border-forest bg-forest-soft/50 text-charcoal font-medium'
                        : 'border-border text-muted hover:text-charcoal'
                    }`}
                  >
                    <input
                      type="radio"
                      name="intent"
                      checked={accommodation.intent === intent}
                      onChange={() => setAccommodation({ ...accommodation, intent })}
                      className="accent-forest"
                    />
                    <span>{INTENT_LABELS[intent]}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">Target city</label>
                <CityAutocomplete value={accommodation.city} onChange={handleCityChange} />
              </div>
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">
                  Max security deposit (INR, optional)
                </label>
                <input
                  type="number"
                  step={5000}
                  value={accommodation.maxDeposit ?? ''}
                  placeholder="e.g. 50000"
                  onChange={(e) =>
                    setAccommodation({
                      ...accommodation,
                      maxDeposit: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-border text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-charcoal mb-1.5">
                {accommodation.intent === 'looking_for_flatmate'
                  ? 'Approximate flat locality (up to 6 nearby areas)'
                  : 'Preferred localities (search by area, district, or landmark)'}
              </label>
              {accommodation.city ? (
                <LocalityAutocomplete
                  city={accommodation.city}
                  selected={accommodation.preferredLocalities}
                  onToggle={toggleLocality}
                />
              ) : (
                <p className="text-xs text-muted">Select a target city above to search localities.</p>
              )}
            </div>

            {accommodation.intent === 'looking_for_flatmate' ? (
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-charcoal mb-1.5">
                    Property type
                  </label>
                  <select
                    value={accommodation.propertyType ?? ''}
                    onChange={(e) =>
                      setAccommodation({
                        ...accommodation,
                        propertyType: (e.target.value || undefined) as AccommodationPreferences['propertyType'],
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-border text-sm bg-surface"
                  >
                    <option value="">Select type</option>
                    {PROPERTY_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-charcoal mb-1.5">
                    Available rooms
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={accommodation.availableRooms ?? ''}
                    placeholder="e.g. 1"
                    onChange={(e) =>
                      setAccommodation({
                        ...accommodation,
                        availableRooms: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-border text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-charcoal mb-1.5">
                    Monthly maintenance (INR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={accommodation.maintenance ?? ''}
                    placeholder="e.g. 2000"
                    onChange={(e) =>
                      setAccommodation({
                        ...accommodation,
                        maintenance: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-border text-sm"
                  />
                </div>
              </div>
            ) : (
              accommodation.city && (
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-charcoal mb-1.5">
                      Workplace / campus locality (kept private)
                    </label>
                    <LocalityAutocomplete
                      city={accommodation.city}
                      selected={accommodation.workplaceLocality ? [accommodation.workplaceLocality] : []}
                      max={1}
                      placeholder="Optional — used only for shared neighbourhood math"
                      onToggle={(loc) =>
                        setAccommodation((prev) => ({
                          ...prev,
                          workplaceLocality: prev.workplaceLocality === loc ? undefined : loc,
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-charcoal mb-1.5">
                      Max preferred aerial distance
                    </label>
                    <select
                      value={accommodation.maxPreferredDistanceKm ?? ''}
                      onChange={(e) =>
                        setAccommodation({
                          ...accommodation,
                          maxPreferredDistanceKm: e.target.value
                            ? Number(e.target.value)
                            : undefined,
                        })
                      }
                      className="w-full px-3.5 py-2 rounded-xl border border-border text-sm bg-surface"
                    >
                      <option value="">Anywhere in {accommodation.city}</option>
                      {RADIUS_OPTIONS_KM.map((km) => (
                        <option key={km} value={km}>
                          Within {km} km (approximate aerial)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">
                  Minimum monthly budget (INR)
                </label>
                <input
                  type="number"
                  step={500}
                  value={accommodation.budgetMin}
                  onChange={(e) =>
                    setAccommodation({ ...accommodation, budgetMin: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">
                  Maximum monthly budget (INR)
                </label>
                <input
                  type="number"
                  step={500}
                  value={accommodation.budgetMax}
                  onChange={(e) =>
                    setAccommodation({ ...accommodation, budgetMax: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">
                  Target move-in date
                </label>
                <input
                  type="date"
                  value={accommodation.moveInDate}
                  onChange={(e) => setAccommodation({ ...accommodation, moveInDate: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">
                  Expected stay (months)
                </label>
                <input
                  type="number"
                  min={1}
                  max={36}
                  value={accommodation.expectedStayMonths}
                  onChange={(e) =>
                    setAccommodation({
                      ...accommodation,
                      expectedStayMonths: Number(e.target.value),
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">
                  Room preference
                </label>
                <select
                  value={accommodation.roomAvailability}
                  onChange={(e) =>
                    setAccommodation({
                      ...accommodation,
                      roomAvailability: e.target.value as AccommodationPreferences['roomAvailability'],
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border text-sm bg-surface"
                >
                  {ROOM_AVAILABILITIES.map((r) => (
                    <option key={r} value={r}>
                      {ROOM_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">Furnishing</label>
                <select
                  value={accommodation.furnishing}
                  onChange={(e) =>
                    setAccommodation({
                      ...accommodation,
                      furnishing: e.target.value as AccommodationPreferences['furnishing'],
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-border text-sm bg-surface"
                >
                  {FURNISHING_PREFERENCES.map((f) => (
                    <option key={f} value={f}>
                      {FURNISHING_LABELS[f]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="divide-y divide-border">
            {(Object.keys(LIFESTYLE_DIMENSIONS) as LifestyleKey[]).map((key) => {
              const options = LIFESTYLE_DIMENSIONS[key];
              const entry = lifestyle[key];
              return (
                <div key={key} className="py-4 first:pt-0 last:pb-0 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-charcoal">{LIFESTYLE_LABELS[key]}</h3>
                    <div className="flex gap-1">
                      {IMPORTANCE_LEVELS.map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() =>
                            setLifestyle((prev) => ({
                              ...prev,
                              [key]: { ...prev[key], importance: lvl },
                            }))
                          }
                          className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                            entry.importance === lvl
                              ? lvl === 'non_negotiable'
                                ? 'bg-terracotta text-white'
                                : 'bg-forest text-white'
                              : 'bg-canvas border border-border text-muted hover:text-charcoal'
                          }`}
                        >
                          {lvl.replace('_', '-')}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-muted mb-1">Your habit</label>
                      <select
                        value={entry.self}
                        onChange={(e) =>
                          setLifestyle((prev) => ({
                            ...prev,
                            [key]: { ...prev[key], self: e.target.value as never },
                          }))
                        }
                        className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                      >
                        {options.map((opt) => (
                          <option key={opt} value={opt}>
                            {LIFESTYLE_OPTION_LABELS[opt] ?? opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-muted mb-1">
                        Accepted in a flatmate
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {options.map((opt) => {
                          const checked = entry.accepted.includes(opt as never);
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => toggleAcceptedOption(key, opt)}
                              className={`px-2.5 py-1 rounded-md text-xs border transition-colors ${
                                checked
                                  ? 'bg-forest-soft border-forest/40 text-forest font-medium'
                                  : 'bg-surface border-border text-muted hover:text-charcoal'
                              }`}
                            >
                              {LIFESTYLE_OPTION_LABELS[opt] ?? opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {step === 4 && (
          <div className="divide-y divide-border">
            {SCENARIOS.map((sc, idx) => (
              <div key={sc.id} className="py-5 first:pt-0 last:pb-0 space-y-2.5">
                <p className="text-[11px] uppercase tracking-wider font-semibold text-forest">
                  {idx + 1}. {sc.title}
                </p>
                <p className="text-sm text-charcoal font-medium">{sc.prompt}</p>
                <div className="space-y-1.5 pt-1">
                  {sc.options.map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                        scenarios[sc.id] === opt.value
                          ? 'border-forest bg-forest-soft/50 text-charcoal font-medium'
                          : 'border-border bg-canvas/40 text-muted hover:text-charcoal'
                      }`}
                    >
                      <input
                        type="radio"
                        name={sc.id}
                        checked={scenarios[sc.id] === opt.value}
                        onChange={() => setScenarios((prev) => ({ ...prev, [sc.id]: opt.value }))}
                        className="mt-0.5 accent-forest"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-terracotta-soft border border-terracotta/30 text-xs text-terracotta-dark">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between pt-4 border-t border-border">
          <button
            type="button"
            disabled={step === 1 || saving}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border text-sm text-charcoal disabled:opacity-40 hover:bg-sand/50"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void saveAndAdvance()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-forest text-white text-sm font-medium hover:bg-forest-dark disabled:opacity-60"
          >
            {saving ? 'Saving...' : step === 4 ? 'Complete & Discover Flatmates' : 'Save & Continue'}
            {step === 4 ? <Check className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
