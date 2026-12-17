import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useAnimatedScrollHandler, useSharedValue, type SharedValue } from 'react-native-reanimated';

import type { AureyScreenContext } from '@/features/aurey/aurey.types';

export type AureySheetRequest = {
  /** Screen point the sheet grows out of (the bubble's or the orb's centre) and that source's diameter. */
  origin: { x: number; y: number; size: number };
  /** Snapshotted at open time, so a reply that navigates doesn't switch threads mid-read. */
  screenContext: AureyScreenContext;
};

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
  /**
   * Aurey's half sheet, shared by every door into it (the bubble on pushed
   * pages, the orb next to the tab bar), so there is exactly one sheet.
   * `sheetRequest` keeps its last value after closing: the sheet still needs
   * its origin while it animates away.
   */
  sheetOpen: boolean;
  sheetRequest: AureySheetRequest;
  openSheet: (request: AureySheetRequest) => void;
  closeSheet: () => void;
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
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetRequest, setSheetRequest] = useState<AureySheetRequest>({
    origin: { x: 0, y: 0, size: 0 },
    screenContext: { screen: 'home' },
  });

  const openSheet = useCallback((request: AureySheetRequest) => {
    setSheetRequest(request);
    setSheetOpen(true);
  }, []);
  const closeSheet = useCallback(() => setSheetOpen(false), []);

  const value = useMemo<AureyPresenceValue>(
    () => ({
      scrollY,
      busy,
      setBusy,
      reserveBottom,
      setReserveBottom,
      sheetOpen,
      sheetRequest,
      openSheet,
      closeSheet,
    }),
    [scrollY, busy, reserveBottom, sheetOpen, sheetRequest, openSheet, closeSheet],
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
export function useAureyScrollReporter(extra?: SharedValue<number>) {
  const presence = useAureyPresence();
  // Hooks stay unconditional: the fallback is only used when the provider
  // isn't mounted (never in the app, but keeps this safe to call anywhere).
  const fallback = useSharedValue(0);
  const target = presence?.scrollY ?? fallback;

  return useAnimatedScrollHandler((event) => {
    target.value = event.contentOffset.y;
    if (extra) extra.value = event.contentOffset.y;
  });
}
