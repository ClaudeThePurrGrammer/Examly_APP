import { useEffect } from 'react';
import { View } from 'react-native';
import { Circle, Svg } from 'react-native-svg';
import Animated, { useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export type ProgressRingProps = {
  /** 0–1. */
  value: number;
  size?: number;
  strokeWidth?: number;
  /** Overrides the default "N%" center label — e.g. a Timer's MM:SS. */
  label?: React.ReactNode;
  /** `onHero`: white stroke on a translucent white track, for the green v2 surfaces. */
  tone?: 'default' | 'onHero';
  /** Draw duration — Home's ring takes 1100 ms, the detail rings 800. */
  durationMs?: number;
  delayMs?: number;
};

/** Circular hero metric — used where one number deserves more weight than a bar. */
export function ProgressRing({
  value,
  size = 104,
  strokeWidth = 9,
  label,
  tone = 'default',
  durationMs = 600,
  delayMs = 0,
}: ProgressRingProps) {
  const onHero = tone === 'onHero';
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const clamped = Math.min(1, Math.max(0, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  // Same smooth ease as ProgressBar — a Timer's ring ticks toward its new
  // value every second instead of jumping, a static ring animates in once.
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(
      reducedMotion ? 0 : delayMs,
      withTiming(clamped, { duration: reducedMotion ? 0 : durationMs, easing: theme.motion.easing.out }),
    );
  }, [clamped, delayMs, durationMs, progress, reducedMotion, theme.motion.easing.out]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          // `border`, not `muted`: on the light page `muted` sits at 1.07:1
          // against the background, so the track all but disappeared and a
          // timer at 25:00 read as a number floating in nothing. `border` is
          // the hairline tone and measures 1.23:1 in light, 1.21:1 in dark —
          // the ring now reads the same in both themes.
          stroke={onHero ? theme.hero.track : theme.colors.border}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={center}
          cy={center}
          r={radius}
          stroke={onHero ? theme.hero.on : theme.colors.accent}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedProps}
          strokeLinecap="round"
          // Start at 12 o'clock instead of the SVG default of 3 o'clock.
          rotation={-90}
          originX={center}
          originY={center}
        />
      </Svg>
      {label ?? <Text variant="title">{Math.round(clamped * 100)}%</Text>}
    </View>
  );
}
