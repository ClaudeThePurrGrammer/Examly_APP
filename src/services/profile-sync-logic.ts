import { DEFAULT_PREFERENCES } from '@/services/demo-data';
import type { AureyMarkVariant, StudentProfile, StudyPreferences, StudyPriority, Weekday } from '@/types';

/**
 * Pure mapping between the app's profile and the `profiles` row in Supabase (snake_case columns).
 * No network and no storage here, so it can be tested on its own.
 */

export type ProfileRow = {
  user_id: string;
  name: string;
  university: string;
  degree: string;
  daily_minutes: number;
  preferred_days: number[];
  target_date: string | null;
  priority: string;
  onboarding_completed: boolean;
  aurey_appearance: string;
};

const PRIORITIES: readonly StudyPriority[] = ['voti-alti', 'superare-tutti', 'recupero', 'equilibrio'];
const LOOKS: readonly AureyMarkVariant[] = ['filo', 'scintilla', 'fumetto', 'alba'];

export type LocalProfileState = {
  profile: StudentProfile;
  preferences: StudyPreferences;
  onboardingCompleted: boolean;
  aureyLook: AureyMarkVariant;
};

/** What goes up to the server. The picture (colour, symbol, photo file) stays on the device. */
export function toRow(userId: string, local: LocalProfileState): ProfileRow {
  return {
    user_id: userId,
    name: local.profile.name,
    university: local.profile.university,
    degree: local.profile.degree,
    daily_minutes: local.preferences.dailyMinutes,
    preferred_days: [...local.preferences.preferredDays],
    target_date: local.preferences.targetDate,
    priority: local.preferences.priority,
    onboarding_completed: local.onboardingCompleted,
    aurey_appearance: local.aureyLook,
  };
}

/**
 * What the server row says, with every field checked: an unknown priority or look falls back to the
 * default instead of reaching the UI. The local avatar is kept (the table has no column for it), and
 * "onboarding completed" is never taken back from a phone that already finished it.
 */
export function fromRow(row: ProfileRow, local: LocalProfileState): LocalProfileState {
  const days = (row.preferred_days ?? []).filter(
    (d): d is Weekday => Number.isInteger(d) && d >= 0 && d <= 6,
  );
  return {
    profile: {
      ...local.profile,
      name: row.name ?? '',
      university: row.university ?? '',
      degree: row.degree ?? '',
    },
    preferences: {
      dailyMinutes:
        Number.isFinite(row.daily_minutes) && row.daily_minutes > 0
          ? row.daily_minutes
          : DEFAULT_PREFERENCES.dailyMinutes,
      preferredDays: days.length > 0 ? days : DEFAULT_PREFERENCES.preferredDays,
      targetDate: row.target_date ?? null,
      priority: PRIORITIES.includes(row.priority as StudyPriority)
        ? (row.priority as StudyPriority)
        : DEFAULT_PREFERENCES.priority,
    },
    onboardingCompleted: row.onboarding_completed || local.onboardingCompleted,
    aureyLook: LOOKS.includes(row.aurey_appearance as AureyMarkVariant)
      ? (row.aurey_appearance as AureyMarkVariant)
      : local.aureyLook,
  };
}
