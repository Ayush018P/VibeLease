import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { OnboardingPage } from './OnboardingPage';
import * as authHook from '../../hooks/useAuth';

describe('OnboardingPage regression tests', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    vi.spyOn(authHook, 'useAuth').mockReturnValue({
      user: {
        id: 'u1',
        email: 'newuser@example.com',
        isDemo: false,
        availabilityStatus: 'active',
        onboardingCompleted: false,
        profileVersion: 1,
        savedProfiles: [],
        shortlistedLocalities: [],
        recentlyViewed: [],
        savedFilters: null,
        // Exact shape returned by /api/auth/register for a newly registered user
        basic: { photoUrl: '' } as unknown as authHook.AuthUser['basic'],
        accommodation: {
          city: 'Pune',
          preferredLocalities: [],
        } as unknown as authHook.AuthUser['accommodation'],
        lifestyle: {} as unknown as authHook.AuthUser['lifestyle'],
        scenarios: {},
      },
      isLoading: false,
      login: vi.fn(),
      register: vi.fn(),
      loginWithGoogle: vi.fn(),
      startDemoSession: vi.fn(),
      logout: vi.fn(),
      refreshUser: vi.fn().mockResolvedValue(undefined),
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ user: {} }),
      })
    );
  });

  it('transitions from Step 1 -> Step 2 -> Step 3 -> Step 4 without crashing when user.lifestyle is {}', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OnboardingPage />
      </MemoryRouter>
    );

    // Step 1: invalid short name shows validation message rather than crashing
    await user.click(screen.getByRole('button', { name: /Save & Continue/i }));
    expect(screen.getByText(/First name must be at least 2 characters/i)).toBeDefined();

    // Fill valid Step 1 fields
    await user.type(screen.getByPlaceholderText(/e\.g\. Aarav/i), 'Riya');
    await user.type(screen.getByPlaceholderText(/Software Engineer/i), 'Product Designer');
    await user.type(
      screen.getByPlaceholderText(/Share your daily routine/i),
      'Looking for a quiet, tidy 2BHK in Baner with friendly flatmates.'
    );
    await user.click(screen.getByRole('button', { name: /Save & Continue/i }));

    // Step 2 renders
    await waitFor(() => {
      expect(screen.getByText(/Where and how are you looking\?/i)).toBeDefined();
    });

    // Select city (Pune) and locality (Baner) via local Fuse search
    const cityInput = screen.getByPlaceholderText(/Search city/i);
    await user.click(cityInput);
    await user.type(cityInput, 'Pune');
    await user.click(screen.getByRole('button', { name: /Pune/i }));

    const locInput = screen.getByPlaceholderText(/Search locality/i);
    await user.click(locInput);
    await user.type(locInput, 'Baner');
    await user.click(screen.getByRole('button', { name: /Baner/i }));

    // Continue from Step 2 -> Step 3 (previously crashed with TypeError on entry.importance)
    await user.click(screen.getByRole('button', { name: /Save & Continue/i }));

    await waitFor(() => {
      expect(screen.getByText(/Your habits vs\. what you accept/i)).toBeDefined();
      expect(screen.getByText(/Sleep schedule/i)).toBeDefined();
    });

    // Back button works Step 3 -> Step 2
    await user.click(screen.getByRole('button', { name: /Back/i }));
    await waitFor(() => {
      expect(screen.getByText(/Where and how are you looking\?/i)).toBeDefined();
    });

    // Forward Step 2 -> Step 3 -> Step 4
    await user.click(screen.getByRole('button', { name: /Save & Continue/i }));
    await waitFor(() => {
      expect(screen.getByText(/Your habits vs\. what you accept/i)).toBeDefined();
    });
    await user.click(screen.getByRole('button', { name: /Save & Continue/i }));
    await waitFor(() => {
      expect(screen.getByText(/How would you handle shared situations\?/i)).toBeDefined();
    });
  });
});

