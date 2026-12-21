import React, { createContext, useContext } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AccommodationPreferences,
  BasicProfile,
  LifestylePreferences,
  ScenarioAnswers,
} from '@vibelease/shared';
import { apiRequest, ApiError } from '../lib/api';

export interface AuthUser {
  id: string;
  email: string;
  isDemo: boolean;
  availabilityStatus: 'active' | 'paused';
  onboardingCompleted: boolean;
  profileVersion: number;
  basic: BasicProfile | null;
  accommodation: AccommodationPreferences | null;
  lifestyle: LifestylePreferences | null;
  scenarios: ScenarioAnswers;
  savedProfiles: string[];
  shortlistedLocalities: string[];
  recentlyViewed: { userId: string; viewedAt: string }[];
  savedFilters: Record<string, unknown> | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (email: string, password: string) => Promise<AuthUser>;
  loginWithGoogle: (credential: string) => Promise<AuthUser>;
  startDemoSession: () => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const { data: user = null, isLoading } = useQuery<AuthUser | null>({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        const res = await apiRequest<{ user: AuthUser }>('/api/auth/me');
        return res.user;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
  });

  const refreshUser = async () => {
    await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
  };

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    queryClient.setQueryData(['auth', 'me'], res.user);
    return res.user;
  };

  const register = async (email: string, password: string) => {
    const res = await apiRequest<{ user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    queryClient.setQueryData(['auth', 'me'], res.user);
    return res.user;
  };

  const loginWithGoogle = async (credential: string) => {
    const res = await apiRequest<{ user: AuthUser }>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential }),
    });
    queryClient.setQueryData(['auth', 'me'], res.user);
    return res.user;
  };

  const startDemoSession = async () => {
    const res = await apiRequest<{ user: AuthUser }>('/api/auth/demo-session', {
      method: 'POST',
    });
    queryClient.setQueryData(['auth', 'me'], res.user);
    return res.user;
  };

  const logout = async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    queryClient.setQueryData(['auth', 'me'], null);
    queryClient.clear();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        register,
        loginWithGoogle,
        startDemoSession,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

