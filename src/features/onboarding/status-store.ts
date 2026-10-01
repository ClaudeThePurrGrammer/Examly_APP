import { useSyncExternalStore } from 'react';

import { isOnboardingCompleted } from '@/services/onboarding.service';

/**
 * In-memory mirror of the persisted "onboarding completed" flag.
 *
 * The root layout reads it to decide which part of the app is reachable; the
 * last onboarding step flips it after writing to storage. Keeping one shared
 * value avoids re-reading AsyncStorage on every render and lets the router
 * react immediately when onboarding finishes.
 */

export type OnboardingStatus = 'loading' | 'pending' | 'completed';

let status: OnboardingStatus = 'loading';
const listeners = new Set<() => void>();

function setStatus(next: OnboardingStatus) {
  if (status === next) return;
  status = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Reads the persisted flag once. Safe to call more than once. */
export async function loadOnboardingStatus(): Promise<void> {
  try {
    setStatus((await isOnboardingCompleted()) ? 'completed' : 'pending');
  } catch {
    // Unreadable storage: show onboarding rather than an empty app.
    setStatus('pending');
  }
}

export function markOnboardingCompleted() {
  setStatus('completed');
}

export function markOnboardingPending() {
  setStatus('pending');
}

export function useOnboardingStatus(): OnboardingStatus {
  return useSyncExternalStore(subscribe, () => status);
}
