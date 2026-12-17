import { useCallback } from 'react';
import type { ViewProps } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

export type FadeInProps = ViewProps & {
  /** Stagger delay in ms — small offsets make a list of sections feel considered. */
  delay?: number;
  /** Entrance length; the detail headers use the boards' slower 640 ms `hrise`. */
  duration?: number;
  /** Upward travel in pt; the Aurey sheet's cascade uses a shorter 8. */
  drift?: number;
  /** Optional layout transition (e.g. `LinearTransition.springify()...`) for a row that can reorder or be removed while mounted — see `WhatToStudyCard`. */
  layout?: React.ComponentProps<typeof Animated.View>['layout'];
};

/**
 * The app's one entrance animation: the v2 `rise` — opacity and a 12 pt
 * upward drift over 560 ms on the `out` curve (a timing, not a spring, so it
 * matches the boards frame for frame). Used once so every screen's motion stays identical instead of
 * hand-tuned per place. Reduced motion drops the drift and keeps only a
 * quick opacity change (docs/design-language.md §6).
 *
 * Two things this deliberately does NOT do any more.
 *
 * It isn't Reanimated's `entering` prop. `entering` takes the view out of
 * layout flow while it plays, and the view can land pinned near the top of
 * the screen with the animation still attached — on device that showed up
 * as the Planner's sections painting over the navigation bar and the
 * "Aggiungi esame" intro sitting on top of its own header. This was first
 * seen in the web export and wrongly written off as a web-only artifact;
 * screenshots from a real iPhone proved it happens there too. Driving an
 * ordinary `useAnimatedStyle` keeps the view in flow the whole time, so it
 * cannot land anywhere except where the layout puts it.
 *
 * And it doesn't run only on mount. Tab screens stay mounted once visited,
 * so a mount-time entrance played exactly once per launch and every later
 * visit to Home or Esami arrived dead. `useFocusEffect` replays it each
 * time the screen is actually shown.
 *
 * To replay it for content that is swapped in place rather than navigated
 * to — the day panel under Calendario's route chart, which changes every
 * time another bar is tapped — give it a React `key` that changes with the
 * content: `<FadeIn key={selectedDate}>`. Remounting runs `useFocusEffect`
 * again, since the screen is already focused, so the new content arrives
 * with the same entrance as everything else. There is no prop for this on
 * purpose: a prop would mean a second animation trigger to keep in step
 * with the first, and `key` is the mechanism React already has.
 */
export function FadeIn({ delay = 0, duration, drift = 12, style, layout, children, ...rest }: FadeInProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useFocusEffect(
    useCallback(() => {
      progress.value = 0;
      progress.value = withDelay(
        delay,
        reducedMotion
          ? withTiming(1, { duration: theme.motion.duration.reduced })
          : withTiming(1, {
              duration: duration ?? theme.motion.duration.rise,
              easing: theme.motion.easing.out,
            }),
      );
    }, [delay, duration, progress, reducedMotion, theme.motion]),
  );

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: reducedMotion ? 0 : (1 - progress.value) * drift }],
  }));

  return (
    <Animated.View layout={layout} style={[style, animatedStyle]} {...rest}>
      {children}
    </Animated.View>
  );
}
