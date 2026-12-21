import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Edit3, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { apiRequest } from '../../lib/api';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { CityAutocomplete } from '../../components/LocationAutocomplete';

export function ProfilePage() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!user) return null;

  const handleTogglePause = async () => {
    const nextStatus = user.availabilityStatus === 'paused' ? 'active' : 'paused';
    await apiRequest('/api/users/me/preferences', {
      method: 'PUT',
      body: JSON.stringify({ availabilityStatus: nextStatus }),
    });
    await refreshUser();
  };

  const handleCityChange = async (nextCity: string) => {
    await apiRequest('/api/users/me/preferences', {
      method: 'PUT',
      body: JSON.stringify({ targetCity: nextCity }),
    });
    await refreshUser();
  };

  const handleDeleteAccount = async () => {
    await apiRequest('/api/auth/account', { method: 'DELETE' });
    await logout();
    navigate('/auth');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-charcoal tracking-tight">
            Your Profile
          </h1>
          <p className="text-sm text-muted mt-0.5">
            Profile version {user.profileVersion} ·{' '}
            {user.onboardingCompleted ? 'Visible in discovery' : 'Onboarding incomplete'}
          </p>
        </div>
        <Link
          to="/onboarding"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-forest text-white text-sm font-medium hover:bg-forest-dark transition-colors"
        >
          <Edit3 className="w-4 h-4" />
          Edit Preferences &amp; Scenarios
        </Link>
      </div>

      <div className="bg-surface border border-border rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-4">
          <ProfileAvatar
            name={user.basic?.firstName ?? user.email}
            photoUrl={user.basic?.photoUrl}
            size="lg"
          />
          <div>
            <h2 className="font-serif text-2xl text-charcoal">
              {user.basic?.firstName ?? 'Incomplete Profile'}
              {user.basic?.age ? `, ${user.basic.age}` : ''}
            </h2>
            <p className="text-sm text-muted">{user.basic?.occupation ?? user.email}</p>
            <p className="text-xs text-muted mt-1">{user.email}</p>
          </div>
        </div>

        {user.basic?.bio && (
          <p className="text-sm text-charcoal leading-relaxed">{user.basic.bio}</p>
        )}

        {user.accommodation && (
          <div className="grid sm:grid-cols-4 gap-4 pt-5 border-t border-border text-sm">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted">City</p>
              <p className="font-medium text-charcoal mt-0.5">{user.accommodation.city}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted">Localities</p>
              <p className="font-medium text-charcoal mt-0.5">
                {user.accommodation.preferredLocalities.join(', ')}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted">Monthly Budget</p>
              <p className="font-medium text-charcoal mt-0.5 tabular-nums">
                ₹{user.accommodation.budgetMin.toLocaleString('en-IN')}–₹
                {user.accommodation.budgetMax.toLocaleString('en-IN')}/mo
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted">Move-in &amp; Stay</p>
              <p className="font-medium text-charcoal mt-0.5">
                {user.accommodation.moveInDate} · {user.accommodation.expectedStayMonths} months
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="bg-surface border border-border rounded-2xl p-6 space-y-5">
        <h3 className="text-sm font-semibold text-charcoal">Discovery &amp; Location Controls</h3>
        <div className="grid sm:grid-cols-2 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-charcoal mb-1.5">
              Target discovery city
            </label>
            <CityAutocomplete
              value={user.accommodation?.city ?? ''}
              onChange={(c) => void handleCityChange(c)}
            />
          </div>
          <div className="flex items-center justify-between p-3 rounded-xl border border-border bg-canvas/40">
            <div>
              <p className="text-xs font-medium text-charcoal">
                {user.availabilityStatus === 'paused' ? 'Discovery Paused' : 'Active in Discovery'}
              </p>
              <p className="text-[11px] text-muted">
                {user.availabilityStatus === 'paused'
                  ? 'Your profile is hidden from new flatmate searches.'
                  : 'Other flatmates in your city can discover you.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleTogglePause()}
              className="px-3 py-1.5 rounded-lg border border-border bg-surface text-xs font-medium hover:bg-sand/50"
            >
              {user.availabilityStatus === 'paused' ? 'Resume' : 'Pause'}
            </button>
          </div>
        </div>
        {(user.shortlistedLocalities?.length > 0 || user.savedProfiles?.length > 0) && (
          <div className="text-xs text-muted pt-2 border-t border-border flex flex-wrap gap-4">
            <span>Saved profiles: {user.savedProfiles?.length ?? 0}</span>
            <span>
              Shortlisted neighbourhoods:{' '}
              {user.shortlistedLocalities?.length ? user.shortlistedLocalities.join(', ') : 'None'}
            </span>
          </div>
        )}
      </div>

      <div className="bg-surface border border-border rounded-2xl p-6 space-y-3">
        <h3 className="text-sm font-semibold text-charcoal">Privacy &amp; Account Controls</h3>
        <p className="text-xs text-muted leading-relaxed">
          Updating your profile immediately invalidates and recalculates compatibility views.
          Deleting your account permanently removes your profile and active interactions.
        </p>

        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-terracotta/40 text-terracotta-dark text-xs font-medium hover:bg-terracotta-soft transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete account
          </button>
        ) : (
          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => void handleDeleteAccount()}
              className="px-4 py-2 rounded-xl bg-terracotta text-white text-xs font-medium hover:bg-terracotta-dark"
            >
              Confirm permanent deletion
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-3 py-2 rounded-xl border border-border text-xs hover:bg-sand/50"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
