import { useReducedMotion as useReanimatedReducedMotion } from 'react-native-reanimated';

/**
 * Whether the device's "Riduci movimento" accessibility setting is on.
 * Every animation in the app should branch on this — see
 * docs/design-language.md §6 — instead of each component reading the
 * system setting on its own.
 */
export function useReducedMotion(): boolean {
  return useReanimatedReducedMotion();
}
