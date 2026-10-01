import { DEFAULT_PREFERENCES } from '@/services/demo-data';
import { StorageKeys, readJSON, writeJSON } from '@/services/storage';
import type { StudyPreferences } from '@/types';

/** How the student studies: time budget, days, target date, priority. */

export async function getPreferences(): Promise<StudyPreferences> {
  return readJSON<StudyPreferences>(StorageKeys.preferences, DEFAULT_PREFERENCES);
}

export async function savePreferences(preferences: StudyPreferences): Promise<void> {
  await writeJSON(StorageKeys.preferences, preferences);
}
