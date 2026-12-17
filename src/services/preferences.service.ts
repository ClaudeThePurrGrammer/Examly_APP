import { parseMarkVariant } from '@/features/aurey/style-variants';
import { queueProfilePush } from '@/services/profile-sync.service';
import { DEFAULT_PREFERENCES } from '@/services/demo-data';
import { StorageKeys, readJSON, updateJSON, writeJSON } from '@/services/storage';
import type { AureyMarkVariant, StudyPreferences } from '@/types';

/** How the student studies: time budget, days, target date, priority. */

export async function getPreferences(): Promise<StudyPreferences> {
  return readJSON<StudyPreferences>(StorageKeys.preferences, DEFAULT_PREFERENCES);
}

export async function savePreferences(preferences: StudyPreferences): Promise<void> {
  await writeJSON(StorageKeys.preferences, preferences);
  queueProfilePush();
}

/** The look of Aurey's mark; validated on read so a stale value never reaches the UI. */
export async function getAureyMarkVariant(): Promise<AureyMarkVariant> {
  return parseMarkVariant(await readJSON<unknown>(StorageKeys.aureyMarkVariant, null));
}

export async function saveAureyMarkVariant(variant: AureyMarkVariant): Promise<void> {
  await writeJSON(StorageKeys.aureyMarkVariant, variant);
  queueProfilePush();
}

/**
 * Merges a partial change into the stored preferences (Profilo's "Modifica
 * obiettivi"). It goes through `updateJSON` so the read-merge-write is queued
 * with every other write to this key: a stale copy held by a screen can then
 * never overwrite a field the patch did not touch.
 */
export async function updatePreferences(patch: Partial<StudyPreferences>): Promise<StudyPreferences> {
  const next = await updateJSON<StudyPreferences>(StorageKeys.preferences, DEFAULT_PREFERENCES, (current) => ({
    ...current,
    ...patch,
  }));
  queueProfilePush();
  return next;
}
