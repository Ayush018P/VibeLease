import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CompatibilityResult } from '@vibelease/shared';
import { Check, Eye, Sparkles, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { ProfileAvatar } from '../../components/ProfileAvatar';

interface IncomingInterest {
  profile: {
    id: string;
    basic: { firstName: string; age: number; occupation: string; bio: string; photoUrl?: string };
    accommodation: {
      city: string;
      preferredLocalities: string[];
      budgetMin: number;
      budgetMax: number;
    };
  };
  compatibility: CompatibilityResult;
}

export function InterestedInYouPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<{ incomingInterests: IncomingInterest[] }>({
    queryKey: ['matches'],
    queryFn: () => apiRequest<{ incomingInterests: IncomingInterest[] }>('/api/matches'),
  });

  const respondMutation = useMutation({
    mutationFn: ({ targetUserId, action }: { targetUserId: string; action: 'connect' | 'pass' }) =>
      apiRequest('/api/matches/interact', {
        method: 'POST',
        body: JSON.stringify({ targetUserId, action }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['matches'] });
      void queryClient.invalidateQueries({ queryKey: ['discovery'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const incoming = data?.incomingInterests ?? [];

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="font-serif text-2xl sm:text-3xl text-charcoal">Interested in You</h1>
        <p className="text-sm text-muted mt-0.5">
          People who sent you a connection request. Accepting creates a mutual match.
        </p>
      </div>

      {isLoading && <div className="p-10 text-center text-sm text-muted">Loading requests...</div>}

      {!isLoading && incoming.length === 0 && (
        <div className="bg-surface border border-border rounded-xl p-10 text-center space-y-3">
          <Sparkles className="w-6 h-6 text-muted mx-auto" />
          <h2 className="font-serif text-xl text-charcoal">No pending connection requests</h2>
          <p className="text-sm text-muted max-w-md mx-auto">
            When another flatmate sends you a request, they will appear here with compatibility
            reasons.
          </p>
          <Link
            to="/discover"
            className="inline-flex px-4 py-2 rounded-lg bg-forest text-white text-xs font-medium"
          >
            Explore Discover
          </Link>
        </div>
      )}

      <div className="space-y-4">
        {incoming.map(({ profile, compatibility }) => (
          <div
            key={profile.id}
            className="bg-surface border border-border rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-4">
              <ProfileAvatar
                name={profile.basic.firstName}
                photoUrl={profile.basic.photoUrl}
                size="lg"
              />
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h2 className="font-serif text-xl text-charcoal">
                    {profile.basic.firstName}, {profile.basic.age}
                  </h2>
                  <span className="text-xs font-semibold text-forest tabular-nums">
                    {compatibility.overallScore}% fit
                  </span>
                </div>
                <p className="text-xs text-muted">
                  {profile.basic.occupation} · {profile.accommodation.city} (
                  {profile.accommodation.preferredLocalities.join(', ')})
                </p>
                <p className="text-xs text-charcoal font-medium tabular-nums">
                  Budget: ₹{profile.accommodation.budgetMin.toLocaleString('en-IN')}–₹
                  {profile.accommodation.budgetMax.toLocaleString('en-IN')}/mo
                </p>
                <p className="text-xs text-muted max-w-xl">{profile.basic.bio}</p>
                {compatibility.sharedPreferences.length > 0 && (
                  <p className="text-xs text-forest">
                    Shared: {compatibility.sharedPreferences.slice(0, 2).join(' · ')}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                to={`/profiles/${profile.id}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-xs font-medium text-charcoal hover:bg-sand"
              >
                <Eye className="w-3.5 h-3.5" />
                View profile
              </Link>
              <button
                type="button"
                disabled={respondMutation.isPending}
                onClick={() =>
                  respondMutation.mutate({ targetUserId: profile.id, action: 'pass' })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-border text-xs font-medium text-muted hover:text-charcoal hover:bg-sand"
              >
                <X className="w-3.5 h-3.5" />
                Decline
              </button>
              <button
                type="button"
                disabled={respondMutation.isPending}
                onClick={() =>
                  respondMutation.mutate({ targetUserId: profile.id, action: 'connect' })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-forest text-white text-xs font-medium hover:bg-forest-dark"
              >
                <Check className="w-3.5 h-3.5" />
                Accept
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

