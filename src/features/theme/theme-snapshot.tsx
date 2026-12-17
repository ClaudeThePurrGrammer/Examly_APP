import type { RefObject } from 'react';
import type { View } from 'react-native';

import type { ThemeChangeOrigin } from '@/features/theme/theme-context';

/**
 * Web / default half of the theme-change snapshot. The native build uses
 * `theme-snapshot.native.tsx` (Skia); this file is what the web bundle and
 * the type-checker resolve, so the web never loads the Skia canvas.
 *
 * It also fixes the contract both halves implement: a snapshot only has to be
 * something that can be released, and the sweep layer is handed everything it
 * needs as props.
 */

export type ThemeSnapshot = { dispose: () => void };

export type ThemeSweepProps<S = ThemeSnapshot> = {
  snapshot: S;
  origin: ThemeChangeOrigin;
  /** Radius at which the circle has dealt with the whole screen. */
  reach: number;
  width: number;
  height: number;
  /** Radius at which the circle touches the top edge of the screen. */
  statusRadius: number;
  /** Called once, when the circle first reaches `statusRadius`. */
  onStatusReached: () => void;
  /** Called once, when the circle has covered `reach`. */
  onDone: () => void;
};

/** No snapshot on web: null sends the caller down its two-phase fallback. */
export async function captureThemeSnapshot(_viewRef: RefObject<View | null>): Promise<ThemeSnapshot | null> {
  return null;
}

export function ThemeSweep(_props: ThemeSweepProps): null {
  return null;
}
