import { useCallback } from 'react';
import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { hapticFor, type HapticEvent } from '@/components/ui/haptics';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

export type PressableScaleProps = PressableProps & {
  /** How far the content shrinks on press-in. Examly's default is a light, iOS-like squeeze. */
  scaleTo?: number;
  /**
   * Style of the touch area itself (`style` styles the content that scales). Needed when the
   * pressable is a flex child that must grow, e.g. two cards of equal height side by side.
   */
  containerStyle?: StyleProp<ViewStyle>;
  /** Haptic fired on a successful press. `'none'` (default): most taps are navigation, not a confirmed state change — see docs/design-language.md §7. */
  haptic?: HapticEvent | 'none';
};

/**
 * The app's one pressable-with-feedback primitive: a light scale on press
 * (down in 100 ms, back in 160 ms, v2 `press` curve, no bounce), optionally paired with a haptic. `Button`, `Card`, `TopicRow`,
 * `TaskCard` and `ExamCard` all sit on this instead of a bare `Pressable`,
 * so every tappable surface answers a touch the same way. A plain
 * `Pressable` still does the touch handling and resolves function-style /
 * function-children exactly as before — the scale lives on an inner
 * `Animated.View` so nothing about `Pressable`'s own API is lost.
 */
export function PressableScale({
  style,
  children,
  scaleTo = 0.97,
  haptic = 'none',
  containerStyle,
  onPressIn,
  onPressOut,
  onPress,
  ...rest
}: PressableScaleProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePressIn = useCallback(
    (event: GestureResponderEvent) => {
      // Reduced motion: no scale at all, not a shorter one.
      if (!reducedMotion)
        scale.set(withTiming(scaleTo, { duration: 100, easing: theme.motion.easing.press }));
      onPressIn?.(event);
    },
    [onPressIn, reducedMotion, scale, scaleTo, theme.motion.easing.press],
  );

  const handlePressOut = useCallback(
    (event: GestureResponderEvent) => {
      scale.set(
        withTiming(1, {
          duration: theme.motion.duration.press,
          easing: theme.motion.easing.press,
        }),
      );
      onPressOut?.(event);
    },
    [onPressOut, scale, theme.motion.duration.press, theme.motion.easing.press],
  );

  const handlePress = useCallback(
    (event: GestureResponderEvent) => {
      if (haptic !== 'none') void hapticFor(haptic);
      onPress?.(event);
    },
    [haptic, onPress],
  );

  return (
    <Pressable
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
      style={containerStyle}
      {...rest}>
      {(state) => (
        <Animated.View style={[animatedStyle, typeof style === 'function' ? style(state) : style]}>
          {typeof children === 'function' ? children(state) : children}
        </Animated.View>
      )}
    </Pressable>
  );
}
