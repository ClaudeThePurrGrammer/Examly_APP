import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import {
  GRID,
  GUTTER,
  LOGO_ASPECT_RATIO,
  LOGO_FRAME,
  LOGO_PAGES,
  LOGO_SPINE,
  LOGO_SPIRAL,
  LOGO_STROKE,
  LOGO_VIEWBOX,
} from '@/components/ui/logo';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

// react-native-svg has no `pathLength`, which the board uses to give every stroke the same 1100 ms
// whatever its size. Each stroke carries its measured length (viewBox units, whole `d` including
// sub-paths) so a dash of exactly that length reproduces the normalised draw.
// [Inference] Lengths were computed numerically from the path data in logo.tsx; update them if it changes.
const STROKES: { d: string; length: number; delay: number; frame?: boolean; round?: boolean }[] = [
  { d: LOGO_FRAME, length: 1884, delay: 0, frame: true },
  { d: LOGO_SPINE, length: 665, delay: 60 },
  { d: GRID, length: 880, delay: 120 },
  { d: LOGO_SPIRAL, length: 2030.4, delay: 180 },
  { d: LOGO_PAGES[0], length: 441.7, delay: 240, round: true },
  { d: LOGO_PAGES[1], length: 441.7, delay: 240, round: true },
  { d: LOGO_PAGES[2], length: 504.6, delay: 300, round: true },
  { d: LOGO_PAGES[3], length: 504.6, delay: 300, round: true },
  { d: LOGO_PAGES[4], length: 491.9, delay: 360, round: true },
  { d: LOGO_PAGES[5], length: 491.9, delay: 360, round: true },
];

const DRAW_MS = 1100;
const GUTTER_DELAY = 900;
const GUTTER_MS = 700;

function DrawnStroke({ d, length, delay, frame, round }: (typeof STROKES)[number]) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) return;
    progress.set(withDelay(delay, withTiming(1, { duration: DRAW_MS, easing: theme.motion.easing.out })));
    // Runs once at mount of this dedicated component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - progress.value) }));

  return (
    <AnimatedPath
      d={d}
      fill="none"
      stroke={theme.hero.on}
      strokeWidth={LOGO_STROKE}
      // The board squares the frame's ends and mitres its corners; the pages are round, the rest butt.
      strokeLinecap={frame ? 'square' : round ? 'round' : 'butt'}
      strokeLinejoin={frame ? 'miter' : round ? 'round' : undefined}
      strokeDasharray={length}
      animatedProps={animatedProps}
    />
  );
}

function DrawnGutter() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) return;
    opacity.set(
      withDelay(GUTTER_DELAY, withTiming(1, { duration: GUTTER_MS, easing: theme.motion.easing.press })),
    );
    // Runs once at mount of this dedicated component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const animatedProps = useAnimatedProps(() => ({ opacity: opacity.value }));

  return <AnimatedPath d={GUTTER} fill={theme.hero.on} animatedProps={animatedProps} />;
}

/**
 * The Examly mark in white, drawn stroke by stroke on mount as on the boards:
 * ten strokes staggered 0-360 ms, 1100 ms each, then the gutter fades in.
 * The board gives the mark 6 pt of top padding, which `paddingTop` reproduces.
 */
export function DrawnLogo({ height = 88, topInset = 6 }: { height?: number; topInset?: number }) {
  return (
    <View style={{ paddingTop: topInset }}>
      <Svg width={height * LOGO_ASPECT_RATIO} height={height} viewBox={LOGO_VIEWBOX}>
        {STROKES.map((stroke) => (
          <DrawnStroke key={stroke.d} {...stroke} />
        ))}
        <DrawnGutter />
      </Svg>
    </View>
  );
}
