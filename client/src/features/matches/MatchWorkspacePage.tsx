import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import type {
  CompatibilityResult,
  LivingAgreementFields,
  SharedNeighbourhoodRecommendation,
} from '@vibelease/shared';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  ExternalLink,
  FileText,
  Flag,
  MessageSquare,
  Printer,
  Send,
  ShieldAlert,
  UserX,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { apiRequest, ApiError } from '../../lib/api';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { CompatibilityBreakdownCard } from '../../components/CompatibilityBreakdownCard';
import { NeighbourhoodMap } from '../../components/NeighbourhoodMap';
import { DayTogether } from './DayTogether';

interface RuleResponseItem {
  userId: string;
  topic: string;
  stance: 'agree' | 'discuss' | 'prefer_alternative';
  note: string;
}

interface ReviewResponse {
  matchId: string;
  otherUser: {
    id: string;
    basic: { firstName: string; age: number; occupation: string; bio: string; photoUrl?: string };
    accommodation: { preferredLocalities: string[]; budgetMin: number; budgetMax: number };
  };
  compatibility: CompatibilityResult;
  ruleResponses: RuleResponseItem[];
}

interface AgreementData {
  id: string;
  version: number;
  status: 'draft' | 'proposed' | 'counter_proposed' | 'accepted';
  proposedBy: string | null;
  fields: LivingAgreementFields;
  approvals: { userId: string; version: number; acceptedAt: string }[];
}

interface ChatMessage {
  id: string;
  matchId: string;
  senderId: string;
  body: string;
  createdAt: string;
}

const DEFAULT_AGREEMENT_FIELDS: LivingAgreementFields = {
  rentPaymentDate: '5th of every month',
  utilityBillSplit: 'Split electricity, Wi-Fi, and water equally',
  cleaningSchedule: 'Daily kitchen tidy + weekly shared space reset',
  guestExpectations: '48-hour heads-up for overnight guests',
  quietHours: '11:30 PM to 7:00 AM on weekdays',
  sharedGroceries: 'Common staples & cleaning items tracked on Splitwise',
  noticePeriod: '1 full calendar month notice before moving out',
  securityDepositTerms: 'Split equally; refunded once replacement flatmate joins',
  additionalNotes: '',
};

const HOUSEHOLD_RULE_TOPICS = [
  'Kitchen cleanup & dishwashing',
  'Overnight guests & partner visits',
  'AC & high-wattage electricity split',
  'Weekday quiet hours',
];

export function MatchWorkspacePage() {
  const { matchId = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'review' | 'day' | 'neighbourhood' | 'agreement' | 'chat'>('review');
  const [agreementError, setAgreementError] = useState('');
  const [fields, setFields] = useState<LivingAgreementFields>(DEFAULT_AGREEMENT_FIELDS);
  const [ruleNotes, setRuleNotes] = useState<Record<string, string>>({});

  // Chat state
  const [socket, setSocket] = useState<Socket | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [messageInput, setMessageInput] = useState('');
  const [chatError, setChatError] = useState('');

  const { data: review, isLoading: reviewLoading, isError: reviewError } = useQuery<ReviewResponse>({
    queryKey: ['match-review', matchId],
    queryFn: () => apiRequest<ReviewResponse>(`/api/matches/${matchId}/review`),
    enabled: Boolean(matchId),
  });

  const { data: agreementRes } = useQuery<{ agreement: AgreementData | null }>({
    queryKey: ['agreement', matchId],
    queryFn: () => apiRequest<{ agreement: AgreementData | null }>(`/api/agreements/${matchId}`),
    enabled: Boolean(matchId),
  });

  const { data: idealNeighbourhoods } = useQuery<{
    city: string;
    recommendations: SharedNeighbourhoodRecommendation[];
  }>({
    queryKey: ['ideal-neighbourhoods', matchId],
    queryFn: () =>
      apiRequest<{ city: string; recommendations: SharedNeighbourhoodRecommendation[] }>(
        `/api/matches/${matchId}/ideal-neighbourhoods`
      ),
    enabled: Boolean(matchId) && tab === 'neighbourhood',
  });

  useEffect(() => {
    if (agreementRes?.agreement) {
      setFields(agreementRes.agreement.fields);
    }
  }, [agreementRes]);

  const disableSocket =
    import.meta.env.VITE_DISABLE_SOCKET === 'true' ||
    window.location.hostname.endsWith('.vercel.app');

  // Load initial message history
  useEffect(() => {
    if (!matchId) return;
    const load = () => {
      apiRequest<{ messages: ChatMessage[]; hasMore: boolean }>(`/api/messages/${matchId}?limit=30`)
        .then((res) => {
          setMessages(res.messages);
          setHasMoreMessages(res.hasMore);
        })
        .catch(() => {});
    };
    load();
    if (!disableSocket) return;
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [matchId, disableSocket]);

  // Socket.IO connection
  useEffect(() => {
    if (!matchId || disableSocket) return;
    const s = io({ withCredentials: true, transports: ['websocket', 'polling'] });
    setSocket(s);

    s.on('connect', () => {
      setSocketConnected(true);
      setChatError('');
      s.emit('join_match', matchId, (ack: { ok: boolean; error?: string }) => {
        if (!ack.ok) setChatError(ack.error ?? 'Unable to join chat room');
      });
    });

    s.on('disconnect', () => setSocketConnected(false));
    s.on('connect_error', () => {
      setSocketConnected(false);
      setChatError('Live connection interrupted — messages still save via fallback.');
    });

    s.on('new_message', (msg: ChatMessage) => {
      if (msg.matchId !== matchId) return;
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    });

    return () => {
      s.disconnect();
    };
  }, [matchId]);

  const ruleMutation = useMutation({
    mutationFn: (payload: { topic: string; stance: 'agree' | 'discuss' | 'prefer_alternative'; note: string }) =>
      apiRequest(`/api/matches/${matchId}/rules`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['match-review', matchId] });
    },
  });

  const saveAgreementMutation = useMutation({
    mutationFn: (submitProposal: boolean) =>
      apiRequest<{ agreement: AgreementData }>(`/api/agreements/${matchId}`, {
        method: 'PUT',
        body: JSON.stringify({
          expectedVersion: agreementRes?.agreement?.version,
          submitProposal,
          fields,
        }),
      }),
    onSuccess: () => {
      setAgreementError('');
      void queryClient.invalidateQueries({ queryKey: ['agreement', matchId] });
    },
    onError: (err) => {
      setAgreementError(err instanceof ApiError ? err.message : 'Unable to save agreement');
      void queryClient.invalidateQueries({ queryKey: ['agreement', matchId] });
    },
  });

  const acceptAgreementMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ agreement: AgreementData }>(`/api/agreements/${matchId}/accept`, {
        method: 'POST',
        body: JSON.stringify({ expectedVersion: agreementRes?.agreement?.version }),
      }),
    onSuccess: () => {
      setAgreementError('');
      void queryClient.invalidateQueries({ queryKey: ['agreement', matchId] });
    },
    onError: (err) => {
      setAgreementError(err instanceof ApiError ? err.message : 'Unable to accept agreement');
      void queryClient.invalidateQueries({ queryKey: ['agreement', matchId] });
    },
  });

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = messageInput.trim();
    if (!trimmed) return;
    setChatError('');

    if (socket && socketConnected) {
      socket.emit('send_message', { matchId, body: trimmed }, (ack: { ok: boolean; error?: string }) => {
        if (!ack.ok) {
          setChatError(ack.error ?? 'Failed to send message');
        } else {
          setMessageInput('');
        }
      });
    } else {
      try {
        const res = await apiRequest<{ message: ChatMessage }>(`/api/messages/${matchId}`, {
          method: 'POST',
          body: JSON.stringify({ body: trimmed }),
        });
        setMessages((prev) => [...prev, res.message]);
        setMessageInput('');
      } catch (err) {
        setChatError(err instanceof ApiError ? err.message : 'Failed to send message');
      }
    }
  };

  const loadOlderMessages = async () => {
    const oldest = messages[0]?.createdAt;
    if (!oldest) return;
    const res = await apiRequest<{ messages: ChatMessage[]; hasMore: boolean }>(
      `/api/messages/${matchId}?limit=30&before=${encodeURIComponent(oldest)}`
    );
    setMessages((prev) => [...res.messages, ...prev]);
    setHasMoreMessages(res.hasMore);
  };

  const handleUnmatch = async () => {
    await apiRequest(`/api/matches/${matchId}/unmatch`, { method: 'POST' });
    void queryClient.invalidateQueries({ queryKey: ['matches'] });
    navigate('/matches');
  };

  const handleBlock = async () => {
    if (!review) return;
    await apiRequest('/api/matches/block', {
      method: 'POST',
      body: JSON.stringify({ targetUserId: review.otherUser.id }),
    });
    void queryClient.invalidateQueries({ queryKey: ['matches'] });
    navigate('/matches');
  };

  const handleReport = async () => {
    if (!review) return;
    await apiRequest('/api/matches/report', {
      method: 'POST',
      body: JSON.stringify({
        targetUserId: review.otherUser.id,
        reason: 'Inappropriate behavior or misrepresentation',
        details: 'Reported from match workspace',
      }),
    });
    setChatError('Report submitted for review.');
  };

  if (reviewLoading) {
    return <div className="p-8 text-center text-sm text-muted">Loading match workspace...</div>;
  }

  if (reviewError || !review) {
    return (
      <div className="bg-surface border border-border rounded-2xl p-8 text-center space-y-3">
        <p className="text-sm text-muted">This match is unavailable or no longer active.</p>
        <Link to="/matches" className="inline-flex px-4 py-2 rounded-xl bg-forest text-white text-sm">
          Back to Matches
        </Link>
      </div>
    );
  }

  const agreement = agreementRes?.agreement ?? null;
  const userApprovedCurrent = Boolean(
    agreement &&
      user &&
      agreement.approvals.some((a) => a.userId === user.id && a.version === agreement.version)
  );

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/matches"
            className="p-2 rounded-xl border border-border bg-surface hover:bg-sand/60"
            aria-label="Back to matches"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <ProfileAvatar
            name={review.otherUser.basic.firstName}
            photoUrl={review.otherUser.basic.photoUrl}
          />
          <div>
            <h1 className="font-serif text-2xl text-charcoal">
              {review.otherUser.basic.firstName}, {review.otherUser.basic.age}
            </h1>
            <p className="text-xs text-muted">
              {review.otherUser.basic.occupation} • {review.compatibility.overallScore}% compatible
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleUnmatch()}
            className="px-3 py-1.5 rounded-lg border border-border text-xs text-muted hover:text-charcoal"
          >
            Unmatch
          </button>
          <button
            type="button"
            onClick={() => void handleBlock()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border text-xs text-terracotta-dark hover:bg-terracotta-soft"
          >
            <UserX className="w-3.5 h-3.5" />
            Block
          </button>
          <button
            type="button"
            onClick={() => void handleReport()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border text-xs text-muted hover:text-charcoal"
          >
            <Flag className="w-3.5 h-3.5" />
            Report
          </button>
        </div>
      </div>

      <div className="no-print flex flex-wrap gap-5 border-b border-border">
        <button
          type="button"
          onClick={() => setTab('review')}
          className={`inline-flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors ${
            tab === 'review'
              ? 'border-forest text-forest'
              : 'border-transparent text-muted hover:text-charcoal'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          Compatibility Review
        </button>
        <button
          type="button"
          onClick={() => setTab('day')}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
            tab === 'day' ? 'border-forest text-forest' : 'border-transparent text-muted hover:text-charcoal'
          }`}
        >
          A Day Together
        </button>
        <button
          type="button"
          onClick={() => setTab('neighbourhood')}
          className={`inline-flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors ${
            tab === 'neighbourhood'
              ? 'border-forest text-forest'
              : 'border-transparent text-muted hover:text-charcoal'
          }`}
        >
          <Compass className="w-4 h-4" />
          Ideal Neighbourhood
        </button>
        <button
          type="button"
          onClick={() => setTab('agreement')}
          className={`inline-flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors ${
            tab === 'agreement'
              ? 'border-forest text-forest'
              : 'border-transparent text-muted hover:text-charcoal'
          }`}
        >
          <FileText className="w-4 h-4" />
          Living Agreement
        </button>
        <button
          type="button"
          onClick={() => setTab('chat')}
          className={`inline-flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors ${
            tab === 'chat'
              ? 'border-forest text-forest'
              : 'border-transparent text-muted hover:text-charcoal'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          Messages
        </button>
      </div>

      {tab === 'day' && user && (
        <DayTogether
          key={`${user.id}:${matchId}`}
          matchId={matchId}
          userId={user.id}
          name={review.otherUser.basic.firstName}
          notes={fields.additionalNotes ?? ''}
          canDraft={Boolean(agreementRes) && !saveAgreementMutation.isPending}
          onDraft={(additionalNotes) => {
            setFields(current => ({ ...current, additionalNotes }));
            setTab('agreement');
          }}
        />
      )}

      {tab === 'review' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-surface border border-border rounded-2xl p-6">
            <CompatibilityBreakdownCard result={review.compatibility} />
          </div>

          <div className="lg:col-span-6 bg-surface border border-border rounded-2xl p-6 space-y-4">
            <div className="border-b border-border pb-3">
              <h2 className="font-serif text-xl text-charcoal">Household Rule Check-in</h2>
              <p className="text-xs text-muted mt-0.5">
                Independently record your stance on key co-living topics before drafting your
                agreement.
              </p>
            </div>

            <div className="divide-y divide-border">
              {HOUSEHOLD_RULE_TOPICS.map((topic) => {
                const myResp = review.ruleResponses.find(
                  (r) => r.topic === topic && r.userId === user?.id
                );
                const theirResp = review.ruleResponses.find(
                  (r) => r.topic === topic && r.userId !== user?.id
                );

                return (
                  <div key={topic} className="py-4 first:pt-1 last:pb-0 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-charcoal">{topic}</p>
                      {theirResp && (
                        <span className="text-xs text-forest font-medium">
                          {review.otherUser.basic.firstName}: {theirResp.stance.replace('_', ' ')}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(['agree', 'discuss', 'prefer_alternative'] as const).map((stance) => (
                        <button
                          key={stance}
                          type="button"
                          onClick={() =>
                            ruleMutation.mutate({
                              topic,
                              stance,
                              note: ruleNotes[topic] ?? myResp?.note ?? '',
                            })
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs border capitalize transition-colors ${
                            myResp?.stance === stance
                              ? 'bg-forest text-white border-forest'
                              : 'bg-canvas border-border text-muted hover:text-charcoal'
                          }`}
                        >
                          {stance.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                    <input
                      value={ruleNotes[topic] ?? myResp?.note ?? ''}
                      onChange={(e) => setRuleNotes((p) => ({ ...p, [topic]: e.target.value }))}
                      placeholder="Optional note (select a stance above to save)"
                      className="w-full px-3 py-1.5 rounded-lg border border-border bg-canvas/40 text-xs"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'neighbourhood' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 bg-surface border border-border rounded-2xl p-6 space-y-4">
            <div className="border-b border-border pb-3">
              <h2 className="font-serif text-xl text-charcoal">
                Find Our Ideal Neighbourhood
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Balanced areas in {idealNeighbourhoods?.city || 'your city'} using approximate
                straight-line aerial distances. Private workplace locations are never shared.
              </p>
            </div>

            {!idealNeighbourhoods?.recommendations?.length ? (
              <p className="text-xs text-muted py-4">
                Add preferred or workplace localities in both profiles to see shared neighbourhood
                recommendations.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {idealNeighbourhoods.recommendations.map((rec, idx) => (
                  <div key={rec.localityId} className="py-4 first:pt-1 last:pb-0 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-charcoal">
                          {idx + 1}. {rec.name}
                        </p>
                        {rec.distanceAKm !== null && rec.distanceBKm !== null && (
                          <p className="text-xs text-muted mt-0.5 tabular-nums">
                            You: ~{rec.distanceAKm} km · {review.otherUser.basic.firstName}: ~
                            {rec.distanceBKm} km (aerial)
                          </p>
                        )}
                      </div>
                      <a
                        href={rec.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border text-xs font-medium text-forest hover:bg-forest-soft/50 shrink-0"
                      >
                        Directions
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <ul className="space-y-1 text-xs text-charcoal">
                      {rec.reasons.map((reason) => (
                        <li key={reason}>· {reason}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-6">
            {idealNeighbourhoods?.city && (
              <NeighbourhoodMap
                city={idealNeighbourhoods.city}
                markers={idealNeighbourhoods.recommendations.map((r) => ({
                  id: r.localityId,
                  name: r.name,
                  lat: r.lat,
                  lng: r.lng,
                  subtitle:
                    r.distanceAKm !== null && r.distanceBKm !== null
                      ? `~${r.distanceAKm} km & ~${r.distanceBKm} km aerial`
                      : undefined,
                }))}
                selectedLocality={idealNeighbourhoods.recommendations[0]?.name}
                heightClass="h-[420px]"
              />
            )}
          </div>
        </div>
      )}

      {tab === 'agreement' && (
        <div className="bg-surface border border-border rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="font-serif text-2xl text-charcoal">Shared Living Agreement</h2>
                {agreement && (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                      agreement.status === 'accepted'
                        ? 'bg-forest-soft text-forest'
                        : 'bg-terracotta-soft text-terracotta-dark'
                    }`}
                  >
                    {agreement.status.replace('_', ' ')} • v{agreement.version}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted mt-1">
                Both flatmates must explicitly accept the exact same version. Editing any term
                creates a new version and clears earlier approvals.
              </p>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border text-xs font-medium hover:bg-sand/50"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Export PDF
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-sand/60 border border-border text-xs text-charcoal flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-terracotta-dark shrink-0 mt-0.5" />
            <span>
              <strong>Informal Household Understanding:</strong> This checklist records mutual
              expectations between flatmates. It is not a legally enforceable rental contract or
              substitute for a registered Leave & License agreement.
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {(
              [
                ['rentPaymentDate', 'Rent payment date'],
                ['utilityBillSplit', 'Utility bill split'],
                ['cleaningSchedule', 'Cleaning schedule'],
                ['guestExpectations', 'Guest expectations'],
                ['quietHours', 'Quiet hours'],
                ['sharedGroceries', 'Shared grocery expenses'],
                ['noticePeriod', 'Departure notice period'],
                ['securityDepositTerms', 'Security deposit responsibilities'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-xs font-medium text-charcoal mb-1">{label}</label>
                <input
                  value={fields[key]}
                  onChange={(e) => setFields((prev) => ({ ...prev, [key]: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-border text-sm"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-charcoal mb-1">
              Additional household notes
            </label>
            <textarea
              rows={2}
              value={fields.additionalNotes ?? ''}
              onChange={(e) => setFields((prev) => ({ ...prev, additionalNotes: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-xl border border-border text-sm"
            />
          </div>

          {agreementError && (
            <div className="p-3 rounded-xl bg-terracotta-soft border border-terracotta/30 text-xs text-terracotta-dark">
              {agreementError}
            </div>
          )}

          <div className="no-print flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
            <div className="text-xs text-muted">
              {agreement
                ? `${agreement.approvals.filter((a) => a.version === agreement.version).length} of 2 flatmates accepted v${agreement.version}`
                : 'Not yet proposed'}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saveAgreementMutation.isPending}
                onClick={() => saveAgreementMutation.mutate(false)}
                className="px-4 py-2 rounded-xl border border-border text-sm font-medium hover:bg-sand/50"
              >
                Save Draft
              </button>
              <button
                type="button"
                disabled={saveAgreementMutation.isPending}
                onClick={() => saveAgreementMutation.mutate(true)}
                className="px-4 py-2 rounded-xl bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark"
              >
                {agreement ? 'Counter-Propose New Version' : 'Propose Agreement'}
              </button>
              {agreement && agreement.status !== 'draft' && !userApprovedCurrent && (
                <button
                  type="button"
                  disabled={acceptAgreementMutation.isPending}
                  onClick={() => acceptAgreementMutation.mutate()}
                  className="px-5 py-2 rounded-xl bg-forest text-white text-sm font-medium hover:bg-forest-dark"
                >
                  Accept v{agreement.version}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'chat' && (
        <div className="bg-surface border border-border rounded-2xl flex flex-col h-[520px]">
          <div className="px-5 py-3 border-b border-border flex items-center justify-between">
            <span className="text-xs font-medium text-charcoal">
              Private chat with {review.otherUser.basic.firstName}
            </span>
            <span
              className={`text-xs ${socketConnected ? 'text-forest' : 'text-terracotta-dark'}`}
            >
              {socketConnected ? 'Live connected' : 'Reconnecting...'}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {hasMoreMessages && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => void loadOlderMessages()}
                  className="text-xs text-forest font-medium hover:underline"
                >
                  Load earlier messages
                </button>
              </div>
            )}

            {messages.length === 0 && (
              <p className="text-center text-sm text-muted py-12">
                Start the conversation — align on locality visit timings, rent split, or house rules.
              </p>
            )}

            {messages.map((m) => {
              const isMine = m.senderId === user?.id;
              return (
                <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${
                      isMine
                        ? 'bg-forest text-white rounded-br-sm'
                        : 'bg-sand text-charcoal rounded-bl-sm'
                    }`}
                  >
                    <p>{m.body}</p>
                    <p
                      className={`text-[10px] mt-1 ${
                        isMine ? 'text-white/75' : 'text-muted'
                      }`}
                    >
                      {new Date(m.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {chatError && (
            <div className="px-4 py-2 bg-terracotta-soft text-xs text-terracotta-dark">
              {chatError}
            </div>
          )}

          <form onSubmit={handleSendMessage} className="p-3 border-t border-border flex gap-2">
            <input
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              placeholder="Write a message..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm focus:outline-none focus:ring-2 focus:ring-forest/30"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-forest text-white text-sm font-medium hover:bg-forest-dark"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

