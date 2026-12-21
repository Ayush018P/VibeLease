import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Bookmark,
  Building2,
  Calculator,
  Compass,
  HeartHandshake,
  HelpCircle,
  LogOut,
  Map as MapIcon,
  MessageSquare,
  Settings,
  Sparkles,
  User,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { apiRequest } from '../lib/api';
import { ProfileAvatar } from './ProfileAvatar';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const { data: notifData } = useQuery<{ unreadCount: number }>({
    queryKey: ['notifications', 'count'],
    queryFn: () => apiRequest<{ unreadCount: number }>('/api/notifications'),
    enabled: Boolean(user),
    refetchInterval: 30_000,
  });

  const { data: matchData } = useQuery<{
    matches: { unreadCount: number }[];
    incomingInterests: unknown[];
  }>({
    queryKey: ['matches'],
    queryFn: () =>
      apiRequest<{ matches: { unreadCount: number }[]; incomingInterests: unknown[] }>(
        '/api/matches'
      ),
    enabled: Boolean(user && user.onboardingCompleted),
  });

  const unreadNotifications = notifData?.unreadCount ?? 0;
  const incomingCount = matchData?.incomingInterests?.length ?? 0;
  const unreadMessages = (matchData?.matches ?? []).reduce((sum, m) => sum + (m.unreadCount || 0), 0);

  const handleLogout = async () => {
    await logout();
    navigate('/auth');
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-canvas text-charcoal flex flex-col">
        <header className="no-print sticky top-0 z-30 bg-surface/95 backdrop-blur-sm border-b border-border">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-forest text-white flex items-center justify-center font-serif text-base font-semibold">
                V
              </span>
              <span className="font-serif text-xl tracking-tight font-semibold text-charcoal">
                VibeLease
              </span>
            </Link>
          </div>
        </header>
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">{children}</main>
      </div>
    );
  }

  const primaryNav = [
    { to: '/discover', label: 'Discover', icon: Compass },
    { to: '/rooms', label: 'Explore Rooms', icon: Building2 },
    { to: '/map', label: 'Map', icon: MapIcon },
    { to: '/saved', label: 'Saved', icon: Bookmark, count: user.savedProfiles?.length || 0 },
  ];

  const socialNav = [
    { to: '/interested', label: 'Interested in You', icon: Sparkles, count: incomingCount },
    { to: '/matches', label: 'Matches', icon: HeartHandshake },
    { to: '/messages', label: 'Messages', icon: MessageSquare, count: unreadMessages },
    { to: '/notifications', label: 'Notifications', icon: Bell, count: unreadNotifications },
    { to: '/calculator', label: 'Calculator', icon: Calculator },
  ];

  const mobileTabs = [
    { to: '/discover', label: 'Discover', icon: Compass },
    { to: '/saved', label: 'Saved', icon: Bookmark },
    { to: '/matches', label: 'Matches', icon: HeartHandshake },
    { to: '/messages', label: 'Messages', icon: MessageSquare, count: unreadMessages },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="min-h-screen bg-canvas text-charcoal flex">
      {/* Desktop Left Sidebar (232px) */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-[232px] lg:shrink-0 bg-surface border-r border-border sticky top-0 h-screen">
        <div className="h-14 px-5 flex items-center justify-between border-b border-border">
          <Link to="/discover" className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-forest text-white flex items-center justify-center font-serif text-base font-semibold">
              V
            </span>
            <span className="font-serif text-lg tracking-tight font-semibold text-charcoal">
              VibeLease
            </span>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          <div className="space-y-0.5">
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted">
              Explore
            </p>
            {primaryNav.map(({ to, label, icon: Icon, count }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-forest-soft text-forest'
                      : 'text-charcoal/80 hover:bg-sand hover:text-charcoal'
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {label}
                </span>
                {count ? (
                  <span className="text-[11px] font-semibold text-forest tabular-nums">{count}</span>
                ) : null}
              </NavLink>
            ))}
          </div>

          <div className="space-y-0.5">
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted">
              Connections
            </p>
            {socialNav.map(({ to, label, icon: Icon, count }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-forest-soft text-forest'
                      : 'text-charcoal/80 hover:bg-sand hover:text-charcoal'
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {label}
                </span>
                {count ? (
                  <span className="px-1.5 py-0.5 rounded-md bg-terracotta text-white text-[10px] font-semibold tabular-nums">
                    {count}
                  </span>
                ) : null}
              </NavLink>
            ))}
          </div>
        </div>

        {/* Sidebar Bottom Section */}
        <div className="border-t border-border p-3 space-y-1">
          <div className="flex items-center gap-2.5 px-2 py-2">
            <ProfileAvatar
              name={user.basic?.firstName || user.email}
              photoUrl={user.basic?.photoUrl}
              size="sm"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-charcoal truncate">
                {user.basic?.firstName || 'Complete profile'}
              </p>
              <p className="text-[11px] text-muted truncate">
                {user.accommodation?.city || 'Select city'}
              </p>
            </div>
          </div>

          <NavLink
            to="/profile"
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                isActive ? 'bg-forest-soft text-forest' : 'text-muted hover:text-charcoal hover:bg-sand'
              }`
            }
          >
            <Settings className="w-3.5 h-3.5" />
            Profile settings
          </NavLink>
          <NavLink
            to="/methodology"
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium ${
                isActive ? 'bg-forest-soft text-forest' : 'text-muted hover:text-charcoal hover:bg-sand'
              }`
            }
          >
            <HelpCircle className="w-3.5 h-3.5" />
            Help &amp; Scoring
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium text-muted hover:text-charcoal hover:bg-sand"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        {user.isDemo && (
          <div className="no-print bg-terracotta-soft border-b border-terracotta/20 px-4 py-1.5 text-xs text-charcoal text-center">
            <span className="font-semibold text-terracotta-dark">Demo Environment</span>
            <span className="mx-1.5 text-muted">·</span>
            <span className="text-muted">
              Isolated fictional profiles; actions do not affect real user accounts.
            </span>
          </div>
        )}

        {/* Top Bar */}
        <header className="no-print sticky top-0 z-20 bg-surface/95 backdrop-blur-sm border-b border-border h-14 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/discover" className="lg:hidden flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-forest text-white flex items-center justify-center font-serif text-base font-semibold">
                V
              </span>
              <span className="font-serif text-lg font-semibold">VibeLease</span>
            </Link>
            <span className="hidden lg:inline-block text-xs text-muted">
              {user.accommodation?.city
                ? `Searching in ${user.accommodation.city}`
                : 'Complete onboarding to start matching'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {(user.savedProfiles?.length ?? 0) >= 2 && (
              <Link
                to="/compare"
                className="px-3 py-1.5 rounded-lg border border-border text-xs font-medium text-charcoal hover:bg-sand"
              >
                Compare ({Math.min(3, user.savedProfiles.length)})
              </Link>
            )}
            <Link
              to="/notifications"
              className="relative p-2 rounded-lg border border-border text-charcoal hover:bg-sand"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-terracotta text-white text-[10px] font-semibold flex items-center justify-center">
                  {unreadNotifications}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="lg:hidden p-2 rounded-lg border border-border text-muted hover:text-charcoal"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur-sm border-t border-border flex justify-around py-1.5 px-1 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
        {mobileTabs.map(({ to, label, icon: Icon, count }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center min-w-[58px] min-h-[44px] gap-0.5 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                isActive ? 'text-forest' : 'text-muted'
              }`
            }
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
            {count ? (
              <span className="absolute top-1 right-2 w-2 h-2 rounded-full bg-terracotta" />
            ) : null}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
