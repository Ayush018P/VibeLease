import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { LIFESTYLE_OPTION_LABELS, type CompatibilityResult } from '@vibelease/shared';
import { apiRequest } from '../../lib/api';
import { ProfileAvatar } from '../../components/ProfileAvatar';

interface SavedItem {
  profile: {
    id: string;
    basic: { firstName: string; age: number; occupation: string; photoUrl?: string };
    accommodation: {
      intent: string;
      city: string;
      preferredLocalities: string[];
      budgetMin: number;
      budgetMax: number;
      moveInDate: string;
    };
    lifestyleSummary: Record<string, string>;
  };
  compatibility: CompatibilityResult;
}

export function ComparePage() {
  const [searchParams] = useSearchParams();
  const idsParam = searchParams.get('ids');
  const requestedIds = idsParam ? idsParam.split(',').filter(Boolean) : [];

  const { data, isLoading } = useQuery<{ items: SavedItem[] }>({
    queryKey: ['saved-profiles'],
    queryFn: () => apiRequest<{ items: SavedItem[] }>('/api/users/me/saved-profiles'),
  });

  const allSaved = data?.items ?? [];
  const selected = (
    requestedIds.length > 0
      ? allSaved.filter((i) => requestedIds.includes(i.profile.id))
      : allSaved
  ).slice(0, 3);

  if (isLoading) {
    return <div className="p-10 text-center text-sm text-muted">Loading comparison...</div>;
  }

  if (selected.length < 2) {
    return (
      <div className="bg-surface border border-border rounded-xl p-10 text-center space-y-3">
        <h1 className="font-serif text-2xl text-charcoal">Compare Saved Flatmates</h1>
        <p className="text-sm text-muted max-w-md mx-auto">
          Save at least 2 available profiles to compare housing expectations, budgets, and daily
          habits side by side.
        </p>
        <Link
          to="/saved"
          className="inline-flex px-4 py-2 rounded-lg bg-forest text-white text-xs font-medium"
        >
          Go to Saved Profiles
        </Link>
      </div>
    );
  }

  const rows: { label: string; render: (item: SavedItem) => string }[] = [
    { label: 'Compatibility', render: (i) => `${i.compatibility.overallScore}% (${i.compatibility.completeness}% complete)` },
    { label: 'Housing intention', render: (i) => i.profile.accommodation.intent.replaceAll('_', ' ') },
    {
      label: 'Monthly budget',
      render: (i) =>
        `₹${i.profile.accommodation.budgetMin.toLocaleString('en-IN')}–₹${i.profile.accommodation.budgetMax.toLocaleString('en-IN')}`,
    },
    { label: 'Move-in date', render: (i) => i.profile.accommodation.moveInDate },
    { label: 'Localities', render: (i) => i.profile.accommodation.preferredLocalities.join(', ') },
    { label: 'Food', render: (i) => LIFESTYLE_OPTION_LABELS[i.profile.lifestyleSummary.dietary ?? ''] ?? 'Not specified' },
    { label: 'Smoking', render: (i) => LIFESTYLE_OPTION_LABELS[i.profile.lifestyleSummary.smoking ?? ''] ?? 'Not specified' },
    { label: 'Pets', render: (i) => LIFESTYLE_OPTION_LABELS[i.profile.lifestyleSummary.pets ?? ''] ?? 'Not specified' },
    { label: 'Sleep', render: (i) => LIFESTYLE_OPTION_LABELS[i.profile.lifestyleSummary.sleepSchedule ?? ''] ?? 'Not specified' },
    { label: 'Work arrangement', render: (i) => LIFESTYLE_OPTION_LABELS[i.profile.lifestyleSummary.workArrangement ?? ''] ?? 'Not specified' },
    { label: 'Guest preferences', render: (i) => LIFESTYLE_OPTION_LABELS[i.profile.lifestyleSummary.guestFrequency ?? ''] ?? 'Not specified' },
    { label: 'Cleanliness', render: (i) => LIFESTYLE_OPTION_LABELS[i.profile.lifestyleSummary.cleanliness ?? ''] ?? 'Not specified' },
    {
      label: 'Shared expectations',
      render: (i) => i.compatibility.sharedPreferences.slice(0, 2).join('; ') || '—',
    },
    {
      label: 'Potential differences',
      render: (i) => i.compatibility.differencesToDiscuss.slice(0, 2).join('; ') || 'None surfaced',
    },
    {
      label: 'Non-negotiable conflicts',
      render: (i) =>
        i.compatibility.constraintViolations.length > 0
          ? i.compatibility.constraintViolations.map((v) => v.dimension).join(', ')
          : 'None',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-charcoal">Compare Flatmates</h1>
          <p className="text-sm text-muted mt-0.5">
            Side-by-side practical comparison of up to 3 saved profiles.
          </p>
        </div>
        <Link to="/saved" className="text-xs font-medium text-forest hover:underline">
          Manage saved profiles
        </Link>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block bg-surface border border-border rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-border bg-canvas/60">
              <th className="p-4 w-48 font-semibold text-muted uppercase tracking-wider text-[11px]">
                Dimension
              </th>
              {selected.map(({ profile }) => (
                <th key={profile.id} className="p-4">
                  <div className="flex items-center gap-3">
                    <ProfileAvatar
                      name={profile.basic.firstName}
                      photoUrl={profile.basic.photoUrl}
                      size="sm"
                    />
                    <div>
                      <Link
                        to={`/profiles/${profile.id}`}
                        className="font-serif text-base text-charcoal hover:text-forest"
                      >
                        {profile.basic.firstName}, {profile.basic.age}
                      </Link>
                      <p className="text-[11px] text-muted font-normal">{profile.basic.occupation}</p>
                    </div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row.label}>
                <td className="p-4 font-medium text-charcoal bg-canvas/30">{row.label}</td>
                {selected.map((item) => (
                  <td key={item.profile.id} className="p-4 text-charcoal align-top">
                    {row.render(item)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Comparison Cards */}
      <div className="md:hidden space-y-4">
        {selected.map((item) => (
          <div key={item.profile.id} className="bg-surface border border-border rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-3 border-b border-border pb-3">
              <ProfileAvatar
                name={item.profile.basic.firstName}
                photoUrl={item.profile.basic.photoUrl}
                size="sm"
              />
              <div>
                <Link
                  to={`/profiles/${item.profile.id}`}
                  className="font-serif text-lg text-charcoal"
                >
                  {item.profile.basic.firstName}, {item.profile.basic.age}
                </Link>
                <p className="text-xs text-forest font-medium">
                  {item.compatibility.overallScore}% fit
                </p>
              </div>
            </div>
            <dl className="space-y-1.5 text-xs">
              {rows.slice(1).map((row) => (
                <div key={row.label} className="flex justify-between gap-3">
                  <dt className="text-muted shrink-0">{row.label}</dt>
                  <dd className="text-charcoal text-right">{row.render(item)}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}

