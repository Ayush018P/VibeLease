import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { apiRequest } from '../../lib/api';

interface NotificationItem {
  id: string;
  type: string;
  matchId: string | null;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<{ unreadCount: number; notifications: NotificationItem[] }>({
    queryKey: ['notifications'],
    queryFn: () =>
      apiRequest<{ unreadCount: number; notifications: NotificationItem[] }>('/api/notifications'),
  });

  const markAllMutation = useMutation({
    mutationFn: () => apiRequest('/api/notifications/read-all', { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markOneMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/notifications/${id}/read`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const items = data?.notifications ?? [];

  const handleOpen = (n: NotificationItem) => {
    if (!n.read) markOneMutation.mutate(n.id);
    if (n.type === 'connection_request') {
      navigate('/interested');
    } else if (n.matchId) {
      navigate(n.type === 'new_message' ? `/messages/${n.matchId}` : `/matches/${n.matchId}`);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-charcoal">Notifications</h1>
          <p className="text-sm text-muted mt-0.5">
            Activity updates for connection requests, matches, messages, and agreements.
          </p>
        </div>

        {items.some((n) => !n.read) && (
          <button
            type="button"
            onClick={() => markAllMutation.mutate()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface text-xs font-medium hover:bg-sand"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark all read
          </button>
        )}
      </div>

      {isLoading && <div className="p-10 text-center text-sm text-muted">Loading activity...</div>}

      {!isLoading && items.length === 0 && (
        <div className="bg-surface border border-border rounded-xl p-10 text-center space-y-2">
          <Bell className="w-6 h-6 text-muted mx-auto" />
          <h2 className="font-serif text-xl text-charcoal">No notifications yet</h2>
          <p className="text-sm text-muted">
            Connection requests, mutual matches, and agreement updates will appear here.
          </p>
        </div>
      )}

      {items.length > 0 && (
        <div className="bg-surface border border-border rounded-xl divide-y divide-border">
          {items.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => handleOpen(n)}
              className={`w-full text-left p-4 flex items-start justify-between gap-4 transition-colors hover:bg-sand/50 ${
                !n.read ? 'bg-forest-soft/30' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {!n.read && <span className="w-2 h-2 rounded-full bg-terracotta" />}
                  <p className="text-sm font-medium text-charcoal">{n.title}</p>
                </div>
                <p className="text-xs text-muted">{n.body}</p>
              </div>
              <span className="text-[11px] text-muted shrink-0">
                {new Date(n.createdAt).toLocaleDateString()}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

