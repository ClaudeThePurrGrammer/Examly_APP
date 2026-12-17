import { useEffect } from 'react';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

const BEAM_HEIGHT = 40;
/** Board: the beam travels 110 pt and back (1500 ms, ease-in-out, alternate). */
const TRAVEL = 110;

/**
 * The scanning line over the text box while Aurey reads. A component of its
 * own so the loop starts at mount (CLAUDE.md: no shared-value writes from an
 * effect body that React Compiler would flag on a screen); it is mounted only
 * while loading. With "Riduci movimento" it stays still at the top.
 */
export function ScanBeam() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const y = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    y.value = withRepeat(withTiming(TRAVEL, { duration: 1500, easing: Easing.inOut(Easing.ease) }), -1, true);
    return () => cancelAnimation(y);
  }, [reducedMotion, y]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          height: BEAM_HEIGHT,
          backgroundColor: theme.colors.accentMuted,
          borderBottomWidth: 2,
          borderBottomColor: theme.colors.accentMid,
        },
        style,
      ]}
    />
  );
}
