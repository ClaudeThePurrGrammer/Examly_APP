import { useThemeContext, type ThemeChangeOrigin } from '@/features/theme/theme-context';
import type { ThemeMode } from '@/services/theme.service';
import type { Theme } from '@/constants/theme';

/**
 * Returns the resolved design-system token set: the user's chosen mode
 * (light / dark / system) with "system" already followed against the live
 * device scheme. This is what every screen should render with.
 */
export function useTheme(): Theme {
  return useThemeContext().theme;
}

/**
 * Returns the user's theme *choice* plus a setter — for the Impostazioni
 * toggle, not for rendering colors. Persists automatically.
 *
 * The setter takes an optional screen position: the light/dark change spreads
 * from there, so it comes out of the control that asked for it rather than
 * from nowhere.
 */
export function useThemeMode(): {
  mode: ThemeMode;
  setThemeMode: (mode: ThemeMode, origin?: ThemeChangeOrigin) => void;
} {
  const { mode, setThemeMode } = useThemeContext();
  return { mode, setThemeMode };
}

export type { ThemeMode, ThemeChangeOrigin };
