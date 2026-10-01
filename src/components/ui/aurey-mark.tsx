import { useEffect } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

/**
 * Aurey's mark: the spiral from the Examly logo (`components/ui/logo.tsx`)
 * on its own, cropped tighter to its own bounding box since it now has to
 * read at avatar sizes instead of sitting next to the wordmark.
 */
const VIEWBOX = '70 70 860 620';
const SPIRAL =
  'M110,650 A390,540 0 0 1 500,110 A390,290 0 0 1 890,400 A240,250 0 0 1 650,650 A150,160 0 0 1 500,490 A75,90 0 0 1 575,400 A75,45 0 0 1 650,445';
const STROKE = 34;

const AnimatedSvg = Animated.createAnimatedComponent(Svg);

export type AureyMarkProps = {
  size?: number;
  /** Overrides the ink color. Defaults to the theme accent. */
  color?: string;
  /** "Sta pensando": a slow rotation + breathing scale. Off under Riduci movimento. */
  thinking?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function AureyMark({ size = 32, color, thinking = false, style }: AureyMarkProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const ink = color ?? theme.colors.accent;
  const active = thinking && !reducedMotion;

  const rotation = useSharedValue(0);
  const breath = useSharedValue(1);

  useEffect(() => {
    if (active) {
      rotation.value = withRepeat(withTiming(360, { duration: 6000, easing: Easing.linear }), -1, false);
      breath.value = withRepeat(
        withSequence(
          withTiming(1.06, { duration: 1100, easing: Easing.inOut(Easing.sin) }),
          withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      );
    } else {
      cancelAnimation(rotation);
      cancelAnimation(breath);
      rotation.value = withTiming(0, { duration: 200 });
      breath.value = withTiming(1, { duration: 200 });
    }

    return () => {
      cancelAnimation(rotation);
      cancelAnimation(breath);
    };
  }, [active, rotation, breath]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }, { scale: breath.value }],
  }));

  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Aurey" style={style}>
      <AnimatedSvg width={size} height={size} viewBox={VIEWBOX} style={animatedStyle}>
        <Path
          d={SPIRAL}
          fill="none"
          stroke={ink}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </AnimatedSvg>
    </View>
  );
}
