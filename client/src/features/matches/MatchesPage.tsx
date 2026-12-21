import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CompatibilityResult } from '@vibelease/shared';
import { ArrowRight, Check, UserX, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { ProfileAvatar } from '../../components/ProfileAvatar';

interface OverviewResponse {
  matches: {
    id: string;
    unreadCount: number;
    otherUser: {
      id: string;
      basic: { firstName: string; age: number; occupation: string; photoUrl?: string };
      accommodation: { preferredLocalities: string[]; budgetMin: number; budgetMax: number };
    };
    compatibility: CompatibilityResult;
  }[];
  incomingInterests: {
    profile: {
      id: string;
      basic: { firstName: string; age: number; occupation: string; photoUrl?: string };
      accommodation: { preferredLocalities: string[]; budgetMin: number; budgetMax: number };
    };
    compatibility: CompatibilityResult;
  }[];
  pendingRequests: {
    profile: {
      id: string;
      basic: { firstName: string; age: number; occupation: string; photoUrl?: string };
    };
    compatibility: CompatibilityResult;
  }[];
}

export function MatchesPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<OverviewResponse>({
    queryKey: ['matches'],
    queryFn: () => apiRequest<OverviewResponse>('/api/matches'),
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
    },
  });

  const blockMutation = useMutation({
    mutationFn: (targetUserId: string) =>
      apiRequest('/api/matches/block', {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['matches'] });
    },
  });

  if (isLoading) {
    return <div className="p-12 text-center text-sm text-muted">Loading connections...</div>;
  }

  const matches = data?.matches ?? [];
  const incoming = data?.incomingInterests ?? [];
  const pending = data?.pendingRequests ?? [];

  return (
    <div className="space-y-8">
      <div className="border-b border-border pb-4">
        <h1 className="font-serif text-2xl sm:text-3xl text-charcoal tracking-tight">
          Matches &amp; Connections
        </h1>
        <p className="text-sm text-muted mt-0.5">
          Mutual matches unlock compatibility review, household living agreements, and private
          messaging.
        </p>
      </div>

      {incoming.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-forest">
            Incoming Interests ({incoming.length})
          </h2>
          <div className="bg-surface border border-border rounded-2xl divide-y divide-border">
            {incoming.map(({ profile, compatibility }) => (
              <div
                key={profile.id}
                className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5">
                  <ProfileAvatar name={profile.basic.firstName} photoUrl={profile.basic.photoUrl} />
                  <div>
                    <div className="flex items-baseline gap-2">
                      <h3 className="font-serif text-lg text-charcoal">
                        {profile.basic.firstName}, {profile.basic.age}
                      </h3>
                      <span className="text-xs font-medium text-forest tabular-nums">
                        {compatibility.overallScore}% match
                      </span>
                    </div>
                    <p className="text-xs text-muted">{profile.basic.occupation}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={respondMutation.isPending}
                    onClick={() =>
                      respondMutation.mutate({ targetUserId: profile.id, action: 'pass' })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border text-xs font-medium text-muted hover:text-charcoal hover:bg-sand/50"
                  >
                    <X className="w-3.5 h-3.5" />
                    Pass
                  </button>
                  <button
                    type="button"
                    disabled={respondMutation.isPending}
                    onClick={() =>
                      respondMutation.mutate({ targetUserId: profile.id, action: 'connect' })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-forest text-white text-xs font-medium hover:bg-forest-dark"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Accept &amp; Match
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-charcoal">
          Active Matches ({matches.length})
        </h2>
        {matches.length === 0 ? (
          <div className="bg-surface border border-border rounded-2xl p-10 text-center space-y-3">
            <p className="text-sm text-muted">
              No mutual matches yet. Explore flatmates in Discover or accept incoming interests
              above.
            </p>
            <Link
              to="/discover"
              className="inline-flex px-4 py-2 rounded-xl bg-forest text-white text-sm font-medium"
            >
              Go to Discover
            </Link>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {matches.map((m) => (
              <div
                key={m.id}
                className="bg-surface border border-border rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <ProfileAvatar
                      name={m.otherUser.basic.firstName}
                      photoUrl={m.otherUser.basic.photoUrl}
                    />
                    <div>
                      <h3 className="font-serif text-xl text-charcoal">
                        {m.otherUser.basic.firstName}, {m.otherUser.basic.age}
                      </h3>
                      <p className="text-xs text-muted">{m.otherUser.basic.occupation}</p>
                      <p className="text-xs text-forest font-medium mt-1.5 tabular-nums">
                        {m.compatibility.overallScore}% compatible ·{' '}
                        {m.otherUser.accommodation.preferredLocalities.slice(0, 2).join(', ')}
                      </p>
                    </div>
                  </div>
                  {m.unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-terracotta text-white text-[11px] font-medium">
                      {m.unreadCount} unread
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-border">
                  <Link
                    to={`/matches/${m.id}`}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-forest text-white text-xs font-medium hover:bg-forest-dark transition-colors"
                  >
                    Open Shared Workspace
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => blockMutation.mutate(m.otherUser.id)}
                    className="p-2.5 rounded-xl border border-border text-muted hover:text-terracotta-dark hover:bg-terracotta-soft transition-colors"
                    title="Block user"
                    aria-label="Block user"
                  >
                    <UserX className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {pending.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-muted">
            Pending Sent ({pending.length})
          </h2>
          <div className="bg-surface border border-border rounded-2xl divide-y divide-border">
            {pending.map(({ profile, compatibility }) => (
              <div key={profile.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <ProfileAvatar
                    name={profile.basic.firstName}
                    photoUrl={profile.basic.photoUrl}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-charcoal truncate">
                      {profile.basic.firstName}
                    </p>
                    <p className="text-xs text-muted truncate">{profile.basic.occupation}</p>
                  </div>
                </div>
                <span className="text-xs text-muted tabular-nums shrink-0">
                  {compatibility.overallScore}% match · Awaiting response
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
