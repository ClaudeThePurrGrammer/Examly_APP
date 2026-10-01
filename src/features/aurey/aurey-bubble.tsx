import { router, useFocusEffect, usePathname } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { AureyMark } from '@/components/ui/aurey-mark';
import { hapticFor } from '@/components/ui/haptics';
import { Material } from '@/components/ui/material';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import {
  dismissAureyAttention,
  evaluateAureyAttention,
  type AureyAttention,
} from '@/features/aurey/aurey-attention';
import { useAureyPresence } from '@/features/aurey/aurey-presence';
import { isAureyHidden, parseAureyScreenContext, scopeForScreen } from '@/features/aurey/aurey-routing';
import { AureySheet } from '@/features/aurey/aurey-sheet';
import type { AureyScreenContext, AureyThreadScope } from '@/features/aurey/aurey.types';
import { useTheme } from '@/hooks/use-theme';
import { StorageKeys, readJSON, writeJSON } from '@/services/storage';

const SIZE = 56;
/** Rough clearance for the floating, translucent tab bar — see `(tabs)/_layout.tsx`. */
const TAB_BAR_CLEARANCE = 64;
const TAB_ROUTES = new Set(['/', '/calendario', '/esami', '/progressi']);

/** Scroll delta that counts as a deliberate scroll rather than a jitter. */
const SCROLL_THRESHOLD = 6;
/** Below this offset the bubble always stays out — nothing to get out of the way of yet. */
const SCROLL_IGNORE_TOP = 80;
/** How long the scroll has to be still before the bubble comes back. */
const REVEAL_AFTER_MS = 700;

type Side = 'left' | 'right';

/**
 * Aurey's presence in the app: one draggable bubble, mounted once above
 * navigation, never a menu entry.
 *
 * It snaps to whichever edge you leave it nearest and remembers that side
 * across launches, lifts above whatever a screen reserved at the bottom for
 * its own primary action, slides out of the way while you scroll down and
 * comes back when you stop, and carries a quiet dot when there's something
 * locally true worth saying (see `aurey-attention.ts`).
 *
 * Everything animated here is transform + opacity driven from the UI thread,
 * so dragging and hiding cost the JS thread nothing.
 */
export function AureyBubble() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const presence = useAureyPresence();
  const reducedMotion = useReducedMotion();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const [open, setOpen] = useState(false);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const [attention, setAttention] = useState<AureyAttention>({ active: false, reason: '' });
  const [activeScreenContext, setActiveScreenContext] = useState<AureyScreenContext>({ screen: 'home' });
  const [activeScope, setActiveScope] = useState<AureyThreadScope>('global');

  const hidden = isAureyHidden(pathname);
  const onTabRoute = TAB_ROUTES.has(pathname);

  const margin = theme.spacing.lg;
  const minX = margin;
  const maxX = screenWidth - SIZE - margin;
  const minY = insets.top + theme.spacing.xl;
  const bottomClearance =
    insets.bottom +
    (onTabRoute ? TAB_BAR_CLEARANCE : theme.spacing.lg) +
    (presence?.reserveBottom ?? 0) +
    theme.spacing.md;
  const maxY = Math.max(minY, screenHeight - bottomClearance - SIZE);

  // Position of the bubble's top-left corner, in screen coordinates.
  const x = useSharedValue(maxX);
  const y = useSharedValue(maxY);
  const dragStartX = useSharedValue(0);
  const dragStartY = useSharedValue(0);
  /** 0 = fully visible, 1 = tucked off its edge while scrolling down. */
  const tucked = useSharedValue(0);

  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore the side the student last parked it on. Once, on mount — the
  // bounds effect below is what keeps it in place afterwards.
  useEffect(() => {
    let cancelled = false;
    readJSON<Side | null>(StorageKeys.aureyBubbleSide, null).then((side) => {
      if (cancelled || side === null) return;
      x.value = side === 'left' ? minX : maxX;
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the bubble inside the current bounds when they change (rotation,
  // a screen reserving space for its primary action, the tab bar coming and
  // going between routes).
  useEffect(() => {
    const spring = reducedMotion ? undefined : theme.motion.spring.smooth;
    const nextX = x.value > screenWidth / 2 ? maxX : minX;
    x.value = spring ? withSpring(nextX, spring) : nextX;
    if (y.value > maxY) y.value = spring ? withSpring(maxY, spring) : maxY;
    if (y.value < minY) y.value = spring ? withSpring(minY, spring) : minY;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minX, maxX, minY, maxY, screenWidth]);

  const reveal = useCallback(() => {
    tucked.value = withTiming(0, { duration: theme.motion.duration.base });
  }, [theme.motion.duration.base, tucked]);

  const scheduleReveal = useCallback(() => {
    if (revealTimer.current) clearTimeout(revealTimer.current);
    revealTimer.current = setTimeout(reveal, REVEAL_AFTER_MS);
  }, [reveal]);

  useEffect(() => {
    return () => {
      if (revealTimer.current) clearTimeout(revealTimer.current);
    };
  }, []);

  // Tuck away on a deliberate scroll down, come back on scroll up or when
  // the scrolling stops. Runs entirely on the UI thread except the idle
  // timer, which has to live on JS.
  const scrollY = presence?.scrollY;
  useAnimatedReaction(
    () => scrollY?.value ?? 0,
    (current, previous) => {
      if (previous === null) return;
      const delta = current - previous;
      if (Math.abs(delta) < SCROLL_THRESHOLD) return;

      if (delta > 0 && current > SCROLL_IGNORE_TOP) {
        tucked.value = withTiming(1, { duration: 180 });
      } else if (delta < 0) {
        tucked.value = withTiming(0, { duration: 180 });
      }
      runOnJS(scheduleReveal)();
    },
    [scrollY, scheduleReveal],
  );

  const persistSide = useCallback((side: Side) => {
    void writeJSON(StorageKeys.aureyBubbleSide, side);
  }, []);

  const pan = Gesture.Pan()
    .onStart(() => {
      dragStartX.value = x.value;
      dragStartY.value = y.value;
      tucked.value = withTiming(0, { duration: 120 });
    })
    .onChange((event) => {
      x.value = Math.min(maxX, Math.max(minX, dragStartX.value + event.translationX));
      y.value = Math.min(maxY, Math.max(minY, dragStartY.value + event.translationY));
    })
    .onEnd((event) => {
      // Snap to the nearer edge, biased by the throw's direction.
      const projected = x.value + event.velocityX * 0.08;
      const side: Side = projected + SIZE / 2 > screenWidth / 2 ? 'right' : 'left';
      const target = side === 'right' ? maxX : minX;
      // Reduced motion snaps outright rather than travelling there.
      if (reducedMotion) x.value = target;
      else x.value = withSpring(target, theme.motion.spring.smooth);
      runOnJS(persistSide)(side);
    });

  const openPanel = () => {
    void hapticFor('menuOpened');
    // Read the live position here, on the JS thread, rather than during
    // render: this is the point the panel has to grow out of.
    setOrigin({ x: x.value + SIZE / 2, y: y.value + SIZE / 2 });
    // Snapshotted at open time, not tracked live — if a reply inside the
    // panel ever navigates the app underneath it, the open conversation
    // shouldn't silently jump to a different thread mid-read.
    const screenContext = parseAureyScreenContext(pathname);
    setActiveScreenContext(screenContext);
    setActiveScope(scopeForScreen(screenContext));
    setOpen(true);

    if (attention.active) {
      setAttention({ active: false, reason: '' });
      void dismissAureyAttention();
    }
  };

  const tap = Gesture.Tap()
    .maxDistance(10)
    .onEnd((_event, success) => {
      if (success) runOnJS(openPanel)();
    });

  // Both run together: the tap's `maxDistance` is what tells a tap apart
  // from a drag, so a throw never also opens the panel.
  const gesture = Gesture.Simultaneous(pan, tap);

  // Re-check whether there's anything worth a dot each time the app comes
  // back to a screen where the bubble is visible.
  useFocusEffect(
    useCallback(() => {
      if (hidden) return;
      let cancelled = false;
      evaluateAureyAttention().then((result) => {
        if (!cancelled) setAttention(result);
      });
      return () => {
        cancelled = true;
      };
    }, [hidden]),
  );

  const bubbleStyle = useAnimatedStyle(() => {
    const towardsEdge = x.value + SIZE / 2 > screenWidth / 2 ? 1 : -1;
    // Reduced motion keeps the bubble exactly where it is and only fades
    // it: getting out of the way must not become something sliding across
    // the screen.
    const slide = reducedMotion ? 0 : tucked.value * towardsEdge * (SIZE * 0.7);
    const shrink = reducedMotion ? 1 : 1 - tucked.value * 0.15;
    return {
      transform: [
        { translateX: x.value + slide },
        { translateY: y.value },
        { scale: shrink },
      ],
      opacity: 1 - tucked.value * 0.85,
    };
  });

  return (
    <>
      {!hidden ? (
        <GestureDetector gesture={gesture}>
          <Animated.View
            accessibilityRole="button"
            accessibilityLabel={
              attention.active ? `Apri Aurey — c'è ${attention.reason}` : 'Apri Aurey'
            }
            accessibilityHint="Trascinalo per spostarlo su un lato dello schermo"
            // The drag has a tappable equivalent: a screen reader can't
            // throw the bubble across the screen, so parking it is offered
            // as two plain actions instead.
            accessibilityActions={[
              { name: 'moveLeft', label: 'Sposta a sinistra' },
              { name: 'moveRight', label: 'Sposta a destra' },
            ]}
            onAccessibilityAction={(event) => {
              const target = event.nativeEvent.actionName === 'moveLeft' ? minX : maxX;
              if (reducedMotion) x.value = target;
              else x.value = withSpring(target, theme.motion.spring.smooth);
              persistSide(event.nativeEvent.actionName === 'moveLeft' ? 'left' : 'right');
            }}
            style={[
              {
                position: 'absolute',
                top: 0,
                left: 0,
                width: SIZE,
                height: SIZE,
                borderRadius: SIZE / 2,
                borderWidth: theme.borderWidth.hairline,
                borderColor: theme.colors.border,
              },
              theme.shadows.md,
              bubbleStyle,
            ]}>
            <Material
              style={{
                flex: 1,
                borderRadius: SIZE / 2,
                overflow: 'hidden',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <AureyMark size={28} thinking={presence?.busy ?? false} />
            </Material>

            {attention.active ? (
              <View
                // Decorative: the reason is already in the bubble's label.
                accessible={false}
                style={{
                  position: 'absolute',
                  top: 2,
                  right: 2,
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: theme.colors.warm,
                  borderWidth: 2,
                  borderColor: theme.colors.card,
                }}
              />
            ) : null}
          </Animated.View>
        </GestureDetector>
      ) : null}

      <AureySheet
        visible={open}
        onClose={() => setOpen(false)}
        onExpand={() => {
          setOpen(false);
          const params: Record<string, string> =
            activeScope === 'global'
              ? {}
              : 'examId' in activeScope
                ? { scopeType: 'exam', scopeId: activeScope.examId }
                : { scopeType: 'session', scopeId: activeScope.sessionId };
          router.push({ pathname: '/assistant', params });
        }}
        originX={origin.x}
        originY={origin.y}
        scope={activeScope}
        screenContext={activeScreenContext}
      />
    </>
  );
}
