import { useEffect } from 'react';
import { View, type DimensionValue } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

export type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  /**
   * `subtle` is for a block that repeats many times in one view — the 42 day
   * cells of a month, say. At the default weight a grid of them reads as a
   * wall of grey rather than as a page about to fill in.
   */
  tone?: 'default' | 'subtle';
};

/**
 * One placeholder block — a soft opacity pulse, never a spinner, so a
 * loading list reads as "content is about to appear here" instead of "wait".
 * Opacity-only (no transform/layout involved), and static under reduced
 * motion instead of pulsing.
 */
export function Skeleton({ width = '100%', height = 14, radius, tone = 'default' }: SkeletonProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(reducedMotion ? 0.55 : 0.35);

  useEffect(() => {
    if (reducedMotion) return;
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.8, { duration: 700, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.35, { duration: 700, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
  }, [reducedMotion, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: radius ?? theme.radius.sm,
          backgroundColor: tone === 'subtle' ? theme.colors.border : theme.colors.textSubtle,
        },
        animatedStyle,
      ]}
    />
  );
}

/** One skeleton row shaped like `ExamCard`/`TopicRow` — icon-less, title + a couple of metadata lines. */
export function SkeletonRow({ showDivider = false }: { showDivider?: boolean }) {
  const theme = useTheme();

  return (
    <View
      style={{
        gap: theme.spacing.sm,
        paddingVertical: theme.spacing.md,
        paddingHorizontal: theme.spacing.lg,
        borderTopWidth: showDivider ? theme.borderWidth.hairline : 0,
        borderTopColor: theme.colors.border,
      }}>
      <Skeleton width="55%" height={16} />
      <Skeleton width="35%" height={12} />
    </View>
  );
}

/** A stack of `SkeletonRow`s inside a card-shaped container — drop-in for a `LoadingState` inside a list area. */
export function SkeletonList({ rows = 4 }: { rows?: number }) {
  const theme = useTheme();

  return (
    <View
      style={{
        backgroundColor: theme.colors.card,
        borderRadius: theme.radius.base,
        borderWidth: theme.borderWidth.hairline,
        borderColor: theme.colors.border,
        overflow: 'hidden',
      }}>
      {Array.from({ length: rows }).map((_, index) => (
        <SkeletonRow key={index} showDivider={index > 0} />
      ))}
    </View>
  );
}
