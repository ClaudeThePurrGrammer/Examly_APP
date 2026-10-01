import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

export type ProgressBarProps = {
  /** 0–1. */
  value: number;
  height?: number;
};

export function ProgressBar({ value, height = 8 }: ProgressBarProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const clamped = Math.min(1, Math.max(0, value));

  // Animates in on mount and eases toward any later value — never an
  // instant jump, whether that's the first render or a later update. A
  // timing (not a spring): this is a value converging to a known number,
  // not an object responding to a touch (docs/design-language.md §6).
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(clamped, {
      duration: reducedMotion ? 0 : 600,
      easing: Easing.out(Easing.cubic),
    });
  }, [clamped, progress, reducedMotion]);

  // scaleX, not `width`, so the fill only ever animates transform — never
  // triggers a layout pass on every frame.
  const fillStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.value }] }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={{
        height,
        borderRadius: theme.radius.pill,
        backgroundColor: theme.colors.muted,
        borderWidth: theme.borderWidth.hairline,
        borderColor: theme.colors.border,
        overflow: 'hidden',
      }}>
      <Animated.View
        style={[
          { height: '100%', width: '100%', backgroundColor: theme.colors.accent, transformOrigin: 'left' },
          fillStyle,
        ]}
      />
    </View>
  );
}
