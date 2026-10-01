import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme as useDeviceColorScheme } from 'react-native';

import { Themes, type Theme, type ThemeName } from '@/constants/theme';
import { type ThemeMode, getThemeMode, saveThemeMode } from '@/services/theme.service';

/**
 * Central theme state for the whole app.
 *
 * `mode` is what the user chose (light / dark / system) and is what gets
 * persisted. `resolvedName` is the actual palette in effect right now —
 * `mode` resolved against the live device scheme when mode is "system".
 * Every screen consumes the resolved theme via useTheme(), so a mode change
 * re-renders everything that reads it, with no restart required.
 */

type ThemeContextValue = {
  mode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  theme: Theme;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const deviceScheme = useDeviceColorScheme();
  const [mode, setMode] = useState<ThemeMode>('system');

  // Load the persisted choice once. Until then "system" is a safe default —
  // it matches what the OS is already showing, so there's no flash to fix.
  useEffect(() => {
    getThemeMode().then(setMode);
  }, []);

  const setThemeMode = (next: ThemeMode) => {
    setMode(next);
    saveThemeMode(next);
  };

  const resolvedName: ThemeName = mode === 'system' ? (deviceScheme === 'dark' ? 'dark' : 'light') : mode;

  const value = useMemo<ThemeContextValue>(
    () => ({ mode, setThemeMode, theme: Themes[resolvedName] }),
    [mode, resolvedName],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemeContext(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useThemeContext deve stare dentro ThemeProvider');
  return value;
}
