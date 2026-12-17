import { useEffect } from 'react';
import type { ViewProps } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

export type BreatheProps = ViewProps & {
  /** Lowest opacity of the cycle: 0.4 for today's streak bar, 0.35 for dots. */
  min?: number;
  delay?: number;
};

/**
 * The v2 "breath": opacity 1 → min → 1 over 2.4 s, forever. Started on mount
 * of this component (the React Compiler pattern used across the app); held
 * at full opacity under Riduci movimento.
 *
 * ponytail: keeps running while its screen is in the background; stop it on
 * blur if a profile ever shows it costing frames.
 */
export function Breathe({ min = 0.35, delay = 0, style, ...rest }: BreatheProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) return;
    opacity.value = withDelay(
      delay,
      withRepeat(withTiming(min, { duration: 1200, easing: theme.motion.easing.breath }), -1, true),
    );
    return () => cancelAnimation(opacity);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return <Animated.View style={[style, animatedStyle]} {...rest} />;
}
