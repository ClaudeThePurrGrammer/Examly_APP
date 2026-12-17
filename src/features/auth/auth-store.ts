import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { supabase } from '@/services/supabase';

/**
 * In-memory mirror of the signed-in state, same shape as the onboarding store:
 * the root layout reads it to decide which part of the app is reachable.
 *
 * `devBypass` exists only for a development build WITHOUT Supabase variables, so
 * the rest of the app can still be worked on; it is never reachable in a release
 * build (see `continueWithoutAccount`).
 */

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

export type AuthState = {
  status: AuthStatus;
  email: string | null;
  userId: string | null;
  /** The student opened a password-reset link and has not chosen the new password yet. */
  recovering: boolean;
};

let state: AuthState = {
  status: 'loading',
  email: null,
  userId: null,
  recovering: false,
};
const listeners = new Set<() => void>();

function setState(next: Omit<AuthState, 'recovering'>) {
  if (state.status === next.status && state.userId === next.userId && state.email === next.email) return;
  state = { ...next, recovering: state.recovering };
  listeners.forEach((listener) => listener());
}

/** Up while a reset link's session exists but the new password is not set: the app stays signed out. */
export function setRecovering(recovering: boolean) {
  if (state.recovering === recovering) return;
  state = { ...state, recovering };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let started = false;

/** Reads the stored session once and then follows every change. Safe to call more than once. */
export async function startAuth(): Promise<void> {
  if (started) return;
  started = true;

  const client = supabase;
  if (!client) {
    setState({ status: 'signedOut', email: null, userId: null });
    return;
  }

  try {
    const { data } = await client.auth.getSession();
    setState(
      data.session
        ? {
            status: 'signedIn',
            email: data.session.user.email ?? null,
            userId: data.session.user.id,
          }
        : { status: 'signedOut', email: null, userId: null },
    );
  } catch {
    // Unreadable storage or no network on a refresh: ask for the login rather than guess.
    setState({ status: 'signedOut', email: null, userId: null });
  }

  client.auth.onAuthStateChange((_event, session) => {
    setState(
      session
        ? {
            status: 'signedIn',
            email: session.user.email ?? null,
            userId: session.user.id,
          }
        : { status: 'signedOut', email: null, userId: null },
    );
  });

  // The token refresh timer must not run while the app is in the background.
  AppState.addEventListener('change', (next) => {
    if (next === 'active') client.auth.startAutoRefresh();
    else client.auth.stopAutoRefresh();
  });
}

/** Development only, and only when Supabase is not configured. */
export function continueWithoutAccount(): boolean {
  if (!__DEV__ || supabase) return false;
  setState({ status: 'signedIn', email: null, userId: null });
  return true;
}

export function useAuth(): AuthState {
  return useSyncExternalStore(subscribe, () => state);
}
