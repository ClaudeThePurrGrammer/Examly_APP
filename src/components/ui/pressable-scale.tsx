import { useCallback } from 'react';
import { Pressable, type GestureResponderEvent, type PressableProps } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { hapticFor, type HapticEvent } from '@/components/ui/haptics';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

export type PressableScaleProps = PressableProps & {
  /** How far the content shrinks on press-in. Examly's default is a light, iOS-like squeeze. */
  scaleTo?: number;
  /** Haptic fired on a successful press. `'none'` (default): most taps are navigation, not a confirmed state change — see docs/design-language.md §7. */
  haptic?: HapticEvent | 'none';
};

/**
 * The app's one pressable-with-feedback primitive: a light spring scale on
 * press, optionally paired with a haptic. `Button`, `Card`, `TopicRow`,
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
      scale.value = withSpring(reducedMotion ? 1 : scaleTo, theme.motion.spring.snappy);
      onPressIn?.(event);
    },
    [onPressIn, reducedMotion, scale, scaleTo, theme.motion.spring.snappy],
  );

  const handlePressOut = useCallback(
    (event: GestureResponderEvent) => {
      scale.value = withSpring(1, theme.motion.spring.snappy);
      onPressOut?.(event);
    },
    [onPressOut, scale, theme.motion.spring.snappy],
  );

  const handlePress = useCallback(
    (event: GestureResponderEvent) => {
      if (haptic !== 'none') void hapticFor(haptic);
      onPress?.(event);
    },
    [haptic, onPress],
  );

  return (
    <Pressable onPressIn={handlePressIn} onPressOut={handlePressOut} onPress={handlePress} {...rest}>
      {(state) => (
        <Animated.View style={[animatedStyle, typeof style === 'function' ? style(state) : style]}>
          {typeof children === 'function' ? children(state) : children}
        </Animated.View>
      )}
    </Pressable>
  );
}
