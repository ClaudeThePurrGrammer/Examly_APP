import type { ThemeName } from '@/constants/theme';
import { StorageKeys, readJSON, writeJSON } from '@/services/storage';

/** User-facing theme choice. "system" is the default until they pick one. */
export type ThemeMode = ThemeName | 'system';

export async function getThemeMode(): Promise<ThemeMode> {
  return readJSON<ThemeMode>(StorageKeys.themeMode, 'system');
}

export async function saveThemeMode(mode: ThemeMode): Promise<void> {
  await writeJSON(StorageKeys.themeMode, mode);
}
