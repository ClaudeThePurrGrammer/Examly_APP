import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

const ICON = 38;
/** One wisp's full rise, from appearing above the cup to fading out. */
const RISE_MS = 2400;
/** How far a wisp climbs over one rise, in points. */
const RISE_DISTANCE = 5;

const STROKE = { strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;

/**
 * One line of steam. Each wisp lives in its own overlay so it can move as a
 * view (transform + opacity on the UI thread) rather than by re-rendering
 * SVG paths every frame. `offset` staggers the two wisps by half a cycle,
 * so there is always one rising while the other fades.
 */
function Wisp({
  d,
  clock,
  offset,
  still,
}: {
  d: string;
  clock: SharedValue<number>;
  offset: number;
  still: boolean;
}) {
  const theme = useTheme();

  const style = useAnimatedStyle(() => {
    if (still) return { opacity: 1, transform: [{ translateY: 0 }, { translateX: 0 }] };
    const t = (clock.value + offset) % 1;
    return {
      opacity: interpolate(t, [0, 0.25, 0.7, 1], [0, 1, 0.7, 0]),
      transform: [
        { translateY: interpolate(t, [0, 1], [RISE_DISTANCE / 2, -RISE_DISTANCE]) },
        // A slight sway, so the steam drifts instead of sliding on a rail.
        { translateX: Math.sin(t * Math.PI * 2) * 0.8 },
      ],
    };
  });

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
        <Path d={d} stroke={theme.colors.accent} {...STROKE} />
      </Svg>
    </Animated.View>
  );
}

/**
 * The free-day mark: a cup with two lines of steam rising from it. A day
 * with nothing planned is a pause, and the book from the logo said "study"
 * on exactly the day there was nothing to study.
 */
export function CoffeeBreakMark() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const clock = useSharedValue(0);

  // Started on mount of this component only: the loop belongs to the mark,
  // and stops with it when the selected day stops being free.
  useEffect(() => {
    if (reducedMotion) return;
    clock.value = withRepeat(withTiming(1, { duration: RISE_MS, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(clock);
  }, [clock, reducedMotion]);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 64,
        height: 64,
        borderRadius: theme.radius.pill,
        backgroundColor: theme.colors.accentMuted,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <View style={{ width: ICON, height: ICON }}>
        <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
          <Path d="M4.5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z" stroke={theme.colors.accent} {...STROKE} />
          <Path d="M15.5 11.5h1.5a2.5 2.5 0 0 1 0 5h-1.8" stroke={theme.colors.accent} {...STROKE} />
          <Path d="M3 21.5h14" stroke={theme.colors.accent} opacity={0.5} {...STROKE} />
        </Svg>
        <Wisp d="M8.5 3.5c-1 1.2 1 2 0 3.5" clock={clock} offset={0} still={reducedMotion} />
        <Wisp d="M12 3.5c-1 1.2 1 2 0 3.5" clock={clock} offset={0.5} still={reducedMotion} />
      </View>
    </View>
  );
}
