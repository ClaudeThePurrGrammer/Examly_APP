import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  withTiming,
} from 'react-native-reanimated';

import { PressableScale } from '@/components/ui/pressable-scale';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

const TRACK_W = 51;
const TRACK_H = 31;
const KNOB = 27;
const OFFSET = 2;
const TRAVEL = TRACK_W - KNOB - OFFSET * 2;

export type ToggleProps = {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel: string;
  disabled?: boolean;
};

/**
 * The v2 switch (51x31, 27 knob). Replaces the native `Switch` so the track
 * and knob animate with the app's `press` curve and honour reduced motion
 * identically on iOS, Android and web.
 */
export function Toggle({ value, onValueChange, accessibilityLabel, disabled = false }: ToggleProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const { easing, duration } = theme.motion;

  // Derived from the prop (not set in an effect or handler) so an external
  // change of `value` animates too, and the first frame is already correct.
  const track = useDerivedValue(() =>
    withTiming(value ? 1 : 0, { duration: reducedMotion ? 0 : duration.base, easing: easing.press }),
  );
  const knob = useDerivedValue(() =>
    withTiming(value ? 1 : 0, { duration: reducedMotion ? 0 : duration.menu, easing: easing.press }),
  );

  const off = theme.colors.toggleOff;
  // `accentFill`, not `accent`: in dark `accent` is the light text green and the
  // white knob would nearly vanish on it (same reason Button uses accentFill).
  const on = theme.colors.accentFill;
  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(track.value, [0, 1], [off, on]),
  }));
  const knobStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(knob.value, [0, 1], [0, TRAVEL]) }],
  }));

  return (
    // PressableScale: the board's .press (scale .97 over 100 ms).
    <PressableScale
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      // 31pt tall + 7 above and below = 45pt, past the 44pt minimum.
      hitSlop={{ top: 7, bottom: 7, left: 5, right: 5 }}
      style={{ opacity: disabled ? 0.5 : 1 }}>
      <Animated.View
        style={[{ width: TRACK_W, height: TRACK_H, borderRadius: TRACK_H / 2, padding: OFFSET }, trackStyle]}>
        <Animated.View
          style={[
            {
              width: KNOB,
              height: KNOB,
              borderRadius: KNOB / 2,
              backgroundColor: theme.colors.onAccentFill,
              boxShadow: theme.elevation.knob,
            },
            knobStyle,
          ]}
        />
      </Animated.View>
    </PressableScale>
  );
}
