import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LIFESTYLE_LABELS, LIFESTYLE_OPTION_LABELS, type CompatibilityResult } from '@vibelease/shared';
import { ArrowLeft, Bookmark, Calendar, Check, ExternalLink, MapPin, MessageSquare, Wallet } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { CompatibilityBreakdownCard } from '../../components/CompatibilityBreakdownCard';
import { NeighbourhoodMap } from '../../components/NeighbourhoodMap';

interface ProfileDetailsResponse {
  profile: {
    id: string;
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
      maintenance?: number;
      propertyType?: string;
      availableRooms?: number;
      occupancy?: number;
      moveInDate: string;
      expectedStayMonths: number;
      furnishing: string;
    };
    publicLocalityCenter: { name: string; lat: number; lng: number } | null;
    lifestyleSummary: Record<string, string>;
  };
  compatibility: CompatibilityResult;
  approximateDistanceKm: number | null;
  isSaved: boolean;
  matchId: string | null;
}

export function ProfileDetailsPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading, isError } = useQuery<ProfileDetailsResponse>({
    queryKey: ['profile-detail', id],
    queryFn: () => apiRequest<ProfileDetailsResponse>(`/api/users/${id}`),
    enabled: Boolean(id),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      apiRequest('/api/users/me/save-profile', {
        method: 'POST',
        body: JSON.stringify({ targetUserId: id }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['profile-detail', id] });
      void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });

  const connectMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ matched: boolean; matchId: string | null }>('/api/matches/interact', {
        method: 'POST',
        body: JSON.stringify({ targetUserId: id, action: 'connect' }),
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['profile-detail', id] });
      void queryClient.invalidateQueries({ queryKey: ['matches'] });
      if (res.matched && res.matchId) {
        navigate(`/matches/${res.matchId}`);
      }
    },
  });

  if (isLoading) {
    return <div className="p-12 text-center text-sm text-muted">Loading profile...</div>;
  }

  if (isError || !data) {
    return (
      <div className="bg-surface border border-border rounded-xl p-10 text-center space-y-3">
        <p className="text-sm text-muted">This profile is unavailable.</p>
        <Link to="/discover" className="inline-flex px-4 py-2 rounded-lg bg-forest text-white text-xs font-medium">
          Back to Discover
        </Link>
      </div>
    );
  }

  const { profile, compatibility, approximateDistanceKm, isSaved, matchId } = data;
  const prompts = profile.basic.prompts ?? [];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-charcoal"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => saveMutation.mutate()}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium ${
              isSaved ? 'border-forest bg-forest-soft text-forest' : 'border-border bg-surface text-charcoal'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            {isSaved ? 'Saved' : 'Save profile'}
          </button>

          {matchId ? (
            <Link
              to={`/matches/${matchId}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-forest text-white text-xs font-medium hover:bg-forest-dark"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Open Workspace &amp; Chat
            </Link>
          ) : (
            <button
              type="button"
              disabled={connectMutation.isPending}
              onClick={() => connectMutation.mutate()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-forest text-white text-xs font-medium hover:bg-forest-dark"
            >
              <Check className="w-3.5 h-3.5" />
              {connectMutation.isSuccess ? 'Connection Sent' : 'Connect'}
            </button>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-surface border border-border rounded-xl p-6 space-y-5">
            <ProfileAvatar
              name={profile.basic.firstName}
              photoUrl={profile.basic.photoUrl}
              size="hero"
            />
            <div>
              <h1 className="font-serif text-3xl text-charcoal">
                {profile.basic.firstName}, {profile.basic.age}
              </h1>
              <p className="text-sm text-muted">{profile.basic.occupation}</p>
            </div>

            <div className="grid sm:grid-cols-3 gap-3 py-3 border-y border-border text-xs">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-forest shrink-0" />
                <span>
                  {profile.accommodation.preferredLocalities.join(', ')}
                  {approximateDistanceKm !== null ? ` (~${approximateDistanceKm} km aerial)` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-forest shrink-0" />
                <span>
                  ₹{profile.accommodation.budgetMin.toLocaleString('en-IN')}–₹
                  {profile.accommodation.budgetMax.toLocaleString('en-IN')}/mo
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-forest shrink-0" />
                <span>
                  {profile.accommodation.moveInDate} · {profile.accommodation.expectedStayMonths}m
                </span>
              </div>
            </div>

            <p className="text-sm text-charcoal leading-relaxed">{profile.basic.bio}</p>

            {prompts.length > 0 && (
              <div className="space-y-3 pt-3 border-t border-border">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-muted">
                  Living Prompts
                </h2>
                <div className="space-y-3">
                  {prompts.map((p) => (
                    <div key={p.question} className="p-3.5 rounded-lg bg-canvas border border-border">
                      <p className="text-xs font-medium text-forest">{p.question}</p>
                      <p className="text-sm text-charcoal mt-1">{p.answer}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-border space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-muted">
                Lifestyle &amp; Habits
              </h2>
              <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                {Object.entries(profile.lifestyleSummary).map(([k, val]) => (
                  <div key={k} className="flex justify-between py-1.5 border-b border-border/60">
                    <span className="text-muted">
                      {LIFESTYLE_LABELS[k as keyof typeof LIFESTYLE_LABELS] ?? k}
                    </span>
                    <span className="font-medium text-charcoal">
                      {LIFESTYLE_OPTION_LABELS[val] ?? val}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-surface border border-border rounded-xl p-6">
            <CompatibilityBreakdownCard result={compatibility} />
          </div>

          {profile.accommodation.city && (
            <div className="space-y-2">
              <NeighbourhoodMap
                city={profile.accommodation.city}
                selectedLocality={profile.accommodation.preferredLocalities[0]}
                heightClass="h-[260px]"
              />
              {profile.publicLocalityCenter && (
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${profile.publicLocalityCenter.lat},${profile.publicLocalityCenter.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-forest hover:underline"
                >
                  Open {profile.publicLocalityCenter.name} in Google Maps
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

