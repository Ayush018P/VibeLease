import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import type { CompatibilityResult } from '@vibelease/shared';
import { ArrowLeft, FileText, PanelRightClose, PanelRightOpen, Send } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { apiRequest, ApiError } from '../../lib/api';
import { ProfileAvatar } from '../../components/ProfileAvatar';

interface MatchSummary {
  id: string;
  unreadCount: number;
  lastMessageAt: string;
  otherUser: {
    id: string;
    basic: { firstName: string; age: number; occupation: string; photoUrl?: string };
    accommodation: { city: string; preferredLocalities: string[]; budgetMin: number; budgetMax: number };
  };
  compatibility: CompatibilityResult;
}

interface ChatMessage {
  id: string;
  matchId: string;
  senderId: string;
  body: string;
  createdAt: string;
}

export function MessagesPage() {
  const { matchId: paramMatchId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [showContext, setShowContext] = useState(true);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [input, setInput] = useState('');
  const [chatError, setChatError] = useState('');

  const { data: matchOverview } = useQuery<{ matches: MatchSummary[] }>({
    queryKey: ['matches'],
    queryFn: () => apiRequest<{ matches: MatchSummary[] }>('/api/matches'),
  });

  const matches = matchOverview?.matches ?? [];
  const activeMatchId = paramMatchId || matches[0]?.id || '';
  const activeMatch = matches.find((m) => m.id === activeMatchId);

  const disableSocket =
    import.meta.env.VITE_DISABLE_SOCKET === 'true' ||
    window.location.hostname.endsWith('.vercel.app');

  useEffect(() => {
    if (!activeMatchId) return;
    const loadMessages = () => {
      apiRequest<{ messages: ChatMessage[]; hasMore: boolean }>(
        `/api/messages/${activeMatchId}?limit=30`
      )
        .then((res) => {
          setMessages(res.messages);
          setHasMore(res.hasMore);
          void queryClient.invalidateQueries({ queryKey: ['matches'] });
        })
        .catch(() => {});
    };
    loadMessages();
    if (!disableSocket) return;
    const timer = setInterval(loadMessages, 5000);
    return () => clearInterval(timer);
  }, [activeMatchId, queryClient, disableSocket]);

  useEffect(() => {
    if (!activeMatchId || disableSocket) return;
    const s = io({ withCredentials: true, transports: ['websocket', 'polling'] });
    setSocket(s);

    s.on('connect', () => {
      setConnected(true);
      setChatError('');
      s.emit('join_match', activeMatchId);
    });
    s.on('disconnect', () => setConnected(false));
    s.on('new_message', (msg: ChatMessage) => {
      if (msg.matchId !== activeMatchId) return;
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    });

    return () => {
      s.disconnect();
    };
  }, [activeMatchId]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || !activeMatchId) return;
    setChatError('');

    if (socket && connected) {
      socket.emit('send_message', { matchId: activeMatchId, body: trimmed }, (ack: { ok: boolean; error?: string }) => {
        if (!ack.ok) setChatError(ack.error ?? 'Failed to send');
        else setInput('');
      });
    } else {
      try {
        const res = await apiRequest<{ message: ChatMessage }>(`/api/messages/${activeMatchId}`, {
          method: 'POST',
          body: JSON.stringify({ body: trimmed }),
        });
        setMessages((prev) => [...prev, res.message]);
        setInput('');
      } catch (err) {
        setChatError(err instanceof ApiError ? err.message : 'Failed to send');
      }
    }
  };

  if (matches.length === 0) {
    return (
      <div className="bg-surface border border-border rounded-xl p-10 text-center space-y-3">
        <h1 className="font-serif text-2xl text-charcoal">Messages</h1>
        <p className="text-sm text-muted max-w-md mx-auto">
          Private messaging unlocks once you and another flatmate mutually connect.
        </p>
        <Link
          to="/discover"
          className="inline-flex px-4 py-2 rounded-lg bg-forest text-white text-xs font-medium"
        >
          Discover Flatmates
        </Link>
      </div>
    );
  }

  let lastDateLabel = '';

  return (
    <div className="bg-surface border border-border rounded-xl overflow-hidden grid lg:grid-cols-12 h-[calc(100vh-11rem)] min-h-[480px]">
      {/* Conversation List */}
      <aside
        className={`${
          paramMatchId ? 'hidden lg:flex' : 'flex'
        } lg:col-span-3 border-r border-border flex-col`}
      >
        <div className="px-4 py-3 border-b border-border">
          <h1 className="font-serif text-lg text-charcoal">Conversations</h1>
        </div>
        <div className="flex-1 overflow-y-auto divide-y divide-border">
          {matches.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => navigate(`/messages/${m.id}`)}
              className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                m.id === activeMatchId ? 'bg-forest-soft/60' : 'hover:bg-sand/60'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <ProfileAvatar
                  name={m.otherUser.basic.firstName}
                  photoUrl={m.otherUser.basic.photoUrl}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-charcoal truncate">
                    {m.otherUser.basic.firstName}
                  </p>
                  <p className="text-[11px] text-muted truncate">
                    {m.otherUser.accommodation.preferredLocalities[0]} ·{' '}
                    {m.compatibility.overallScore}% fit
                  </p>
                </div>
              </div>
              {m.unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-terracotta text-white text-[10px] font-semibold">
                  {m.unreadCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </aside>

      {/* Active Conversation */}
      <section
        className={`${
          !paramMatchId && matches.length > 0 ? 'hidden lg:flex' : 'flex'
        } ${showContext ? 'lg:col-span-6' : 'lg:col-span-9'} flex-col min-w-0`}
      >
        {activeMatch && (
          <>
            <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => navigate('/messages')}
                  className="lg:hidden p-1.5 rounded-lg border border-border"
                  aria-label="Back to conversations"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <ProfileAvatar
                  name={activeMatch.otherUser.basic.firstName}
                  photoUrl={activeMatch.otherUser.basic.photoUrl}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-charcoal truncate">
                    {activeMatch.otherUser.basic.firstName}, {activeMatch.otherUser.basic.age}
                  </p>
                  <p className="text-[11px] text-muted">
                    {disableSocket ? 'REST sync' : connected ? 'Live connected' : 'Connecting...'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  to={`/matches/${activeMatch.id}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border text-xs font-medium text-charcoal hover:bg-sand"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Agreement
                </Link>
                <button
                  type="button"
                  onClick={() => setShowContext((s) => !s)}
                  className="hidden lg:inline-flex p-1.5 rounded-lg border border-border text-muted hover:text-charcoal"
                  title="Toggle profile context"
                >
                  {showContext ? (
                    <PanelRightClose className="w-4 h-4" />
                  ) : (
                    <PanelRightOpen className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-canvas/30">
              {hasMore && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={async () => {
                      const oldest = messages[0]?.createdAt;
                      if (!oldest) return;
                      const res = await apiRequest<{ messages: ChatMessage[]; hasMore: boolean }>(
                        `/api/messages/${activeMatchId}?limit=30&before=${encodeURIComponent(oldest)}`
                      );
                      setMessages((prev) => [...res.messages, ...prev]);
                      setHasMore(res.hasMore);
                    }}
                    className="text-xs font-medium text-forest hover:underline"
                  >
                    Load earlier messages
                  </button>
                </div>
              )}

              {messages.length === 0 && (
                <p className="text-center text-xs text-muted py-12">
                  Start the conversation — align on flat visits, move-in timing, or house rules.
                </p>
              )}

              {messages.map((m) => {
                const dateStr = new Date(m.createdAt).toLocaleDateString();
                const showDate = dateStr !== lastDateLabel;
                lastDateLabel = dateStr;
                const isMine = m.senderId === user?.id;

                return (
                  <div key={m.id} className="space-y-2">
                    {showDate && (
                      <div className="text-center">
                        <span className="text-[10px] uppercase tracking-wider text-muted px-2 py-0.5 bg-sand rounded">
                          {dateStr}
                        </span>
                      </div>
                    )}
                    <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[75%] rounded-xl px-3.5 py-2 text-sm ${
                          isMine
                            ? 'bg-forest text-white'
                            : 'bg-surface border border-border text-charcoal'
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
                  </div>
                );
              })}
            </div>

            {chatError && (
              <div className="px-4 py-1.5 bg-terracotta-soft text-xs text-terracotta-dark">
                {chatError}
              </div>
            )}

            <form onSubmit={sendMessage} className="p-3 border-t border-border flex gap-2 bg-surface">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Write a message..."
                className="flex-1 px-3.5 py-2 rounded-lg border border-border text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-forest text-white text-sm font-medium hover:bg-forest-dark"
              >
                <Send className="w-4 h-4" />
                Send
              </button>
            </form>
          </>
        )}
      </section>

      {/* Optional Contextual Profile Panel */}
      {showContext && activeMatch && (
        <aside className="hidden lg:flex lg:col-span-3 border-l border-border flex-col p-4 space-y-4 overflow-y-auto bg-canvas/30">
          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-widest text-muted font-semibold">
              Match Context
            </p>
            <p className="font-serif text-lg text-charcoal">
              {activeMatch.otherUser.basic.firstName} · {activeMatch.compatibility.overallScore}% fit
            </p>
            <p className="text-xs text-muted">{activeMatch.otherUser.basic.occupation}</p>
          </div>

          <div className="space-y-1.5 text-xs">
            <p className="font-semibold text-forest">Shared Ground</p>
            {activeMatch.compatibility.sharedPreferences.slice(0, 3).map((s) => (
              <p key={s} className="text-charcoal">
                · {s}
              </p>
            ))}
          </div>

          <div className="space-y-1.5 text-xs">
            <p className="font-semibold text-terracotta-dark">Discussion Prompts</p>
            {activeMatch.compatibility.differencesToDiscuss.slice(0, 3).map((d) => (
              <p key={d} className="text-muted">
                · {d}
              </p>
            ))}
          </div>

          <div className="pt-2 border-t border-border space-y-2">
            <Link
              to={`/matches/${activeMatch.id}`}
              className="block w-full text-center py-2 rounded-lg bg-forest text-white text-xs font-medium hover:bg-forest-dark"
            >
              Open Full Match Workspace
            </Link>
            <Link
              to={`/profiles/${activeMatch.otherUser.id}`}
              className="block w-full text-center py-2 rounded-lg border border-border bg-surface text-xs font-medium text-charcoal hover:bg-sand"
            >
              View Full Profile
            </Link>
          </div>
        </aside>
      )}
    </div>
  );
}

