import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

export type ProgressBarProps = {
  /** 0–1. */
  value: number;
  height?: number;
  /** `warm` only for "in ritardo" (pace), never for plain days left. */
  tone?: 'accent' | 'warm';
  /**
   * The board's bar: a plain `border`-coloured track with no outline, so the
   * fill is the full `height`. The default keeps the hairline, which eats 1 pt
   * per side (a 5 pt bar shows a 3 pt fill).
   */
  flat?: boolean;
  /** ms before the fill starts moving, for bars that follow a hero's own entrance. */
  delay?: number;
};

export function ProgressBar({
  value,
  height = 8,
  tone = 'accent',
  flat = false,
  delay = 0,
}: ProgressBarProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const clamped = Math.min(1, Math.max(0, value));

  // Animates in on mount and eases toward any later value — never an
  // instant jump, whether that's the first render or a later update. A
  // timing (not a spring): this is a value converging to a known number,
  // not an object responding to a touch (docs/design-language.md §6).
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(
      reducedMotion ? 0 : delay,
      withTiming(clamped, {
        duration: reducedMotion ? 0 : 520,
        easing: theme.motion.easing.out,
      }),
    );
  }, [clamped, delay, progress, reducedMotion, theme.motion.easing.out]);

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
        backgroundColor: flat ? theme.colors.border : theme.colors.muted,
        borderWidth: flat ? 0 : theme.borderWidth.hairline,
        borderColor: theme.colors.border,
        overflow: 'hidden',
      }}>
      <Animated.View
        style={[
          {
            height: '100%',
            width: '100%',
            // Rounds the fill's moving right end (the track's overflow only clips the full bar);
            // scaleX squashes the corner a little at low values, which reads as softer, not wrong.
            borderRadius: theme.radius.pill,
            backgroundColor: tone === 'warm' ? theme.colors.warm : theme.colors.accent,
            transformOrigin: 'left',
          },
          fillStyle,
        ]}
      />
    </View>
  );
}
