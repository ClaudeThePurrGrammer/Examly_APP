import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  useAnimatedScrollHandler,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

type AureyPresenceValue = {
  /**
   * Scroll offset of whichever screen is currently reporting one. The bubble
   * reads it in a worklet to get out of the way while the student scrolls
   * down — a screen that never reports simply keeps the bubble visible.
   */
  scrollY: SharedValue<number>;
  /** True while a reply is streaming, so the mark breathes wherever it's drawn. */
  busy: boolean;
  setBusy: (value: boolean) => void;
  /**
   * Height a screen has reserved at the bottom for its own primary action
   * (Home's pinned "Inizia sessione"). The bubble lifts above it so it never
   * covers the one button that matters on that screen.
   */
  reserveBottom: number;
  setReserveBottom: (value: number) => void;
};

const AureyPresenceContext = createContext<AureyPresenceValue | null>(null);

/**
 * The little bit of shared state Aurey's floating presence needs from the
 * rest of the app: where the current screen is scrolled, whether a reply is
 * in flight, and how much room the screen wants left alone at the bottom.
 *
 * Mounted once at the root layout, above navigation.
 */
export function AureyPresenceProvider({ children }: { children: ReactNode }) {
  const scrollY = useSharedValue(0);
  const [busy, setBusy] = useState(false);
  const [reserveBottom, setReserveBottom] = useState(0);

  const value = useMemo<AureyPresenceValue>(
    () => ({ scrollY, busy, setBusy, reserveBottom, setReserveBottom }),
    [scrollY, busy, reserveBottom],
  );

  return <AureyPresenceContext.Provider value={value}>{children}</AureyPresenceContext.Provider>;
}

export function useAureyPresence(): AureyPresenceValue | null {
  return useContext(AureyPresenceContext);
}

/**
 * Drop-in `onScroll` for a screen's `Animated.ScrollView`/`FlatList`. Runs
 * on the UI thread and only writes one number, so reporting costs a screen
 * nothing. Screens that don't use it are simply screens where the bubble
 * never hides.
 */
export function useAureyScrollReporter() {
  const presence = useAureyPresence();
  // Hooks stay unconditional: the fallback is only used when the provider
  // isn't mounted (never in the app, but keeps this safe to call anywhere).
  const fallback = useSharedValue(0);
  const target = presence?.scrollY ?? fallback;

  return useAnimatedScrollHandler((event) => {
    target.value = event.contentOffset.y;
  });
}
