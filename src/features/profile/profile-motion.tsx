import { useCallback, useRef, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

/** The board's `pop` keyframe starts at 0.94. */
const POP_FROM = 0.94;
/** The board's `bar` keyframe: scaleY 0.04 and opacity 0.4 up to full. */
const BAR_FROM_SCALE = 0.04;
const BAR_FROM_OPACITY = 0.4;
const BAR_DURATION = 520;

/**
 * Both entrances start from `onLayout` rather than from an effect: it is an
 * event handler, so no shared value is written in an effect body (React
 * Compiler), and a `started` ref keeps it to a single run per mount.
 */
function useRunOnce(run: () => void) {
  const started = useRef(false);
  return useCallback(() => {
    if (started.current) return;
    started.current = true;
    run();
  }, [run]);
}

/** Scale-and-fade entrance of the monogram (`pop`, 560 ms). Reduced motion: a plain fade. */
export function PopIn({
  delay = 0,
  style,
  children,
}: {
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  const onLayout = useRunOnce(
    useCallback(() => {
      progress.set(
        withDelay(
          delay,
          reducedMotion
            ? withTiming(1, { duration: theme.motion.duration.reduced, easing: Easing.linear })
            : withTiming(1, { duration: theme.motion.duration.rise, easing: theme.motion.easing.out }),
        ),
      );
    }, [delay, progress, reducedMotion, theme.motion]),
  );

  const animated = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: reducedMotion ? 1 : POP_FROM + (1 - POP_FROM) * progress.value }],
  }));

  return (
    <Animated.View onLayout={onLayout} style={[style, animated]}>
      {children}
    </Animated.View>
  );
}

/** A bar that grows from its base (`bar`, 520 ms). Reduced motion: no animation at all. */
export function GrowBar({
  delay,
  style,
  children,
}: {
  delay: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(reducedMotion ? 1 : 0);

  const onLayout = useRunOnce(
    useCallback(() => {
      if (reducedMotion) return;
      progress.set(
        withDelay(delay, withTiming(1, { duration: BAR_DURATION, easing: theme.motion.easing.out })),
      );
    }, [delay, progress, reducedMotion, theme.motion]),
  );

  const animated = useAnimatedStyle(() => ({
    opacity: BAR_FROM_OPACITY + (1 - BAR_FROM_OPACITY) * progress.value,
    transform: [{ scaleY: BAR_FROM_SCALE + (1 - BAR_FROM_SCALE) * progress.value }],
  }));

  return (
    <Animated.View
      onLayout={onLayout}
      style={[style, { transformOrigin: ['50%', '100%', 0] as [string, string, number] }, animated]}>
      {children}
    </Animated.View>
  );
}
