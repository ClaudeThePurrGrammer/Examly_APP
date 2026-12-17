import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { markGroupTransform, markPivot } from '@/features/aurey/style-variants';
import type { AureyMarkVariant } from '@/types';

/**
 * The four looks of Aurey's mark (board "Personalizza Aurey"). Every layer is
 * a full-size 100x100 SVG with the board's own `<g transform>`, so the glyph
 * lands exactly where the board puts it; a moving layer is a view rotated
 * around the pivot the board's `fill-box` origin resolves to (`markPivot`),
 * and the fixed parts (spark, bubble, centre dot) sit in layers that never spin.
 */
const SPIRAL =
  'M50,50 A3,3 0 0 1 56,50 A6,6 0 0 1 44,50 A9,9 0 0 1 62,50 A12,12 0 0 1 38,50 A15,15 0 0 1 68,50 A18,18 0 0 1 32,50';
const SPIRAL_SHORT =
  'M50,50 A3,3 0 0 1 56,50 A6,6 0 0 1 44,50 A9,9 0 0 1 62,50 A12,12 0 0 1 38,50 A15,15 0 0 1 68,50';
// The Filo's end point; it belongs to the spinning layer, so it travels with the spiral.
const END_DOT_X = 32;
const SPARK = 'M76,17 C77,23 79,25 86,27 C79,29 77,31 76,37 C75,31 73,29 66,27 C73,25 75,23 76,17Z';
const BUBBLE =
  'M50,14 C70,14 86,28 86,46 C86,64 70,78 50,78 C46,78 42,77.3 39,76 L24,87 L26,70 C18,64 14,55 14,46 C14,28 30,14 50,14 Z';
// Upper halves only: the board dashes a full circle to the same result.
const ARC_OUTER = 'M18,64 a32,32 0 0 1 64,0';
const ARC_MIDDLE = 'M31,64 a19,19 0 0 1 38,0';

/** `transformOrigin` as [x, y, z]: the only shape RN accepts for a pivot with a z component. */
type Pivot = [string, string, number];

/** Linear on purpose: a spin that eases would pulse instead of turn. */
const SPIN_MS = 6000;
const SPIN_MS_COUNTER = 4500;

export type StyleMarkProps = {
  variant: AureyMarkVariant;
  /** Side of the square the 100x100 box is drawn in. The glyph does not fill it (the boards leave air). */
  size: number;
  /** The mark's ink; for `fumetto` it fills the bubble and the spiral takes `bubbleInk`. */
  color: string;
  bubbleInk: string;
  /** Spins the moving parts. The caller already folded in Riduci movimento and focus. */
  spinning: boolean;
  /** Hidden from screen readers, for a mark that sits beside text which already says "Aurey". */
  decorative?: boolean;
};

export function StyleMark({ variant, size, color, bubbleInk, spinning, decorative = false }: StyleMarkProps) {
  const layer = { width: size, height: size } as const;
  const [px, py] = markPivot(variant);
  // Array form with an explicit z: RN's string parser rejects a bare `0` as the third value.
  const pivot: Pivot = [`${px.toFixed(2)}%`, `${py.toFixed(2)}%`, 0];
  const transform = markGroupTransform(variant);
  const spin = { spinning, size, pivot } as const;

  return (
    <View
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : 'image'}
      accessibilityLabel={decorative ? undefined : 'Aurey'}
      importantForAccessibility={decorative ? 'no-hide-descendants' : undefined}
      style={layer}>
      {variant === 'filo' ? (
        <Spin {...spin}>
          <Svg {...layer} viewBox="0 0 100 100">
            <G transform={transform}>
              <Path d={SPIRAL} stroke={color} strokeWidth={4.2} {...ROUND} />
              <Circle cx={END_DOT_X} cy={50} r={4.4} fill={color} />
            </G>
          </Svg>
        </Spin>
      ) : null}

      {variant === 'scintilla' ? (
        <>
          <Spin {...spin}>
            <Svg {...layer} viewBox="0 0 100 100">
              <G transform={transform}>
                <Path d={SPIRAL_SHORT} stroke={color} strokeWidth={4.2} {...ROUND} />
              </G>
            </Svg>
          </Spin>
          <Svg {...layer} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
            <Path d={SPARK} fill={color} />
          </Svg>
        </>
      ) : null}

      {variant === 'fumetto' ? (
        <>
          <Svg {...layer} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
            <Path d={BUBBLE} fill={color} />
          </Svg>
          <Spin {...spin}>
            <Svg {...layer} viewBox="0 0 100 100">
              <G transform={transform}>
                <Path d={SPIRAL} stroke={bubbleInk} strokeWidth={3.8} {...ROUND} />
              </G>
            </Svg>
          </Spin>
        </>
      ) : null}

      {variant === 'alba' ? (
        <>
          <Spin {...spin} duration={SPIN_MS}>
            <Svg {...layer} viewBox="0 0 100 100">
              <Path d={ARC_OUTER} stroke={color} strokeWidth={7} {...ROUND} />
            </Svg>
          </Spin>
          <Spin {...spin} duration={SPIN_MS_COUNTER} reverse>
            <Svg {...layer} viewBox="0 0 100 100">
              <Path d={ARC_MIDDLE} stroke={color} strokeWidth={7} {...ROUND} />
            </Svg>
          </Spin>
          <Svg {...layer} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
            <Circle cx={50} cy={64} r={6} fill={color} />
          </Svg>
        </>
      ) : null}
    </View>
  );
}

const ROUND = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

type SpinProps = {
  spinning: boolean;
  size: number;
  /** CSS `transform-origin`, three values: RN 0.86 rejects the two-value form. */
  pivot: Pivot;
  duration?: number;
  reverse?: boolean;
  children: ReactNode;
};

/**
 * Still layers render as plain children; spinning ones mount `Spinner`, which
 * starts its loop on mount and stops it on unmount. That keeps shared values
 * out of an effect that reacts to props (React Compiler rule in CLAUDE.md).
 */
function Spin({ spinning, size, pivot, duration = SPIN_MS, reverse = false, children }: SpinProps) {
  const layer = { width: size, height: size, position: 'absolute', top: 0, left: 0 } as const;
  return spinning ? (
    <Spinner style={[layer, { transformOrigin: pivot }]} duration={duration} reverse={reverse}>
      {children}
    </Spinner>
  ) : (
    <View style={layer}>{children}</View>
  );
}

function Spinner({
  style,
  duration,
  reverse,
  children,
}: {
  style: object;
  duration: number;
  reverse: boolean;
  children: ReactNode;
}) {
  const angle = useSharedValue(0);

  useEffect(() => {
    angle.value = withRepeat(
      withTiming(reverse ? -360 : 360, { duration, easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(angle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  return <Animated.View style={[style, spin]}>{children}</Animated.View>;
}
