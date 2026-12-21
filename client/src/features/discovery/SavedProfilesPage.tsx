import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CompatibilityResult } from '@vibelease/shared';
import { Bookmark, Eye, GitCompare, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import { ProfileAvatar } from '../../components/ProfileAvatar';

interface SavedItem {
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
}

export function SavedProfilesPage() {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const { data, isLoading } = useQuery<{ items: SavedItem[] }>({
    queryKey: ['saved-profiles'],
    queryFn: () => apiRequest<{ items: SavedItem[] }>('/api/users/me/saved-profiles'),
  });

  const removeMutation = useMutation({
    mutationFn: (targetUserId: string) =>
      apiRequest('/api/users/me/save-profile', {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      }),
    onSuccess: (_res, targetUserId) => {
      setSelectedIds((prev) => prev.filter((id) => id !== targetUserId));
      void queryClient.invalidateQueries({ queryKey: ['saved-profiles'] });
      void refreshUser();
    },
  });

  const items = data?.items ?? [];

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-charcoal">Saved Profiles</h1>
          <p className="text-sm text-muted mt-0.5">
            Select up to 3 saved profiles to compare side by side.
          </p>
        </div>

        {selectedIds.length >= 2 && (
          <button
            type="button"
            onClick={() => navigate(`/compare?ids=${selectedIds.join(',')}`)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-forest text-white text-xs font-medium hover:bg-forest-dark"
          >
            <GitCompare className="w-4 h-4" />
            Compare Selected ({selectedIds.length})
          </button>
        )}
      </div>

      {isLoading && <div className="p-10 text-center text-sm text-muted">Loading saved profiles...</div>}

      {!isLoading && items.length === 0 && (
        <div className="bg-surface border border-border rounded-xl p-10 text-center space-y-3">
          <Bookmark className="w-6 h-6 text-muted mx-auto" />
          <h2 className="font-serif text-xl text-charcoal">No saved profiles yet</h2>
          <p className="text-sm text-muted max-w-md mx-auto">
            Save flatmates from Discover or Explore Rooms to shortlist and compare them before
            connecting.
          </p>
          <Link
            to="/discover"
            className="inline-flex px-4 py-2 rounded-lg bg-forest text-white text-xs font-medium"
          >
            Browse Discover
          </Link>
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map(({ profile, compatibility }) => {
          const checked = selectedIds.includes(profile.id);
          return (
            <div
              key={profile.id}
              className={`bg-surface border rounded-xl p-5 flex flex-col justify-between gap-4 ${
                checked ? 'border-forest ring-1 ring-forest/20' : 'border-border'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <ProfileAvatar
                      name={profile.basic.firstName}
                      photoUrl={profile.basic.photoUrl}
                    />
                    <div>
                      <h3 className="font-serif text-lg text-charcoal">
                        {profile.basic.firstName}, {profile.basic.age}
                      </h3>
                      <p className="text-xs text-muted">{profile.basic.occupation}</p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSelect(profile.id)}
                    aria-label={`Select ${profile.basic.firstName} for comparison`}
                    className="w-4 h-4 accent-forest mt-1"
                  />
                </div>

                <div className="text-xs text-muted space-y-1">
                  <p>
                    {profile.accommodation.city} ·{' '}
                    {profile.accommodation.preferredLocalities.join(', ')}
                  </p>
                  <p className="text-charcoal font-medium tabular-nums">
                    ₹{profile.accommodation.budgetMin.toLocaleString('en-IN')}–₹
                    {profile.accommodation.budgetMax.toLocaleString('en-IN')}/mo ·{' '}
                    <span className="text-forest">{compatibility.overallScore}% fit</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-border">
                <Link
                  to={`/profiles/${profile.id}`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-border text-xs font-medium text-charcoal hover:bg-sand"
                >
                  <Eye className="w-3.5 h-3.5" />
                  View profile
                </Link>
                <button
                  type="button"
                  onClick={() => removeMutation.mutate(profile.id)}
                  className="p-2 rounded-lg border border-border text-muted hover:text-terracotta-dark"
                  title="Remove from saved"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

