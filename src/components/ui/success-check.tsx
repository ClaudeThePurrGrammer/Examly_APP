import { useEffect } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

export type SuccessCheckProps = {
  size?: number;
};

/**
 * The one "you're done" confirmation in the app — a checkmark that pops
 * into its accent-filled circle, never confetti or a burst (per the brief:
 * restrained, not a performance). Transform (`scale`) + opacity only, and
 * under reduced motion it's a plain fade-in with no scale at all.
 */
export function SuccessCheck({ size = 64 }: SuccessCheckProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(reducedMotion ? 1 : 0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: reducedMotion ? theme.motion.duration.fast : theme.motion.duration.base });
    if (!reducedMotion) {
      scale.value = withSequence(
        withSpring(1.08, theme.motion.spring.snappy),
        withSpring(1, theme.motion.spring.gentle),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: theme.colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
        },
        animatedStyle,
      ]}>
      <Icon name="check" size={size * 0.45} color={theme.colors.onAccent} />
    </Animated.View>
  );
}
