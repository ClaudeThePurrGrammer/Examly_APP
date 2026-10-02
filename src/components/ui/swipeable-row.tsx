import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Icon, type IconName } from '@/components/ui/icon';
import { hapticFor, type HapticEvent } from '@/components/ui/haptics';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

export type SwipeAction = {
  label: string;
  icon: IconName;
  /** Background revealed behind the row while dragging toward this action. */
  color: string;
  /**
   * What committing this action *is*, so the row doesn't pick a vibration
   * itself — completing and postponing shouldn't feel the same. Defaults to
   * a neutral state change.
   */
  haptic?: HapticEvent;
  onTrigger: () => void;
};

export type SwipeableRowProps = {
  children: ReactNode;
  /** Revealed dragging left-to-right (e.g. "Completa"). */
  leftAction?: SwipeAction;
  /** Revealed dragging right-to-left (e.g. "Rimanda", "Sposta a domani"). */
  rightAction?: SwipeAction;
  /**
   * What the row itself is painted with. It has to be opaque — the action
   * sits behind it — so a row on a borderless list passes the page colour
   * here instead of letting the default card tone give it an edge the rows
   * beside it don't have.
   */
  background?: string;
};

const TRIGGER_DISTANCE = 96;
const MAX_DRAG = 132;
const TRIGGER_VELOCITY = 800;

/**
 * Mail/Promemoria-style swipe: dragging horizontally reveals a colored
 * action behind the row; releasing past the trigger distance (or a fast
 * flick) commits it with a haptic, releasing short of it springs the row
 * back. Transform-only (`translateX`), so the row itself never re-layouts
 * while dragging — only the reveal views' opacity tracks progress.
 */
export function SwipeableRow({ children, leftAction, rightAction, background }: SwipeableRowProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const translateX = useSharedValue(0);
  const dragStartX = useSharedValue(0);

  const settle = (toValue: number) => {
    translateX.value = reducedMotion
      ? withTiming(toValue, { duration: theme.motion.duration.fast })
      : withSpring(toValue, theme.motion.spring.snappy);
  };

  const commit = (action: SwipeAction) => {
    void hapticFor(action.haptic ?? 'stateChanged');
    action.onTrigger();
    settle(0);
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-10, 10])
    .onStart(() => {
      dragStartX.value = translateX.value;
    })
    .onChange((event) => {
      const next = dragStartX.value + event.translationX;
      const min = rightAction ? -MAX_DRAG : 0;
      const max = leftAction ? MAX_DRAG : 0;
      translateX.value = Math.min(max, Math.max(min, next));
    })
    .onEnd((event) => {
      if (leftAction && (translateX.value > TRIGGER_DISTANCE || event.velocityX > TRIGGER_VELOCITY)) {
        runOnJS(commit)(leftAction);
        return;
      }
      if (rightAction && (translateX.value < -TRIGGER_DISTANCE || event.velocityX < -TRIGGER_VELOCITY)) {
        runOnJS(commit)(rightAction);
        return;
      }
      translateX.value = reducedMotion
        ? withTiming(0, { duration: theme.motion.duration.fast })
        : withSpring(0, theme.motion.spring.snappy);
    });

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: translateX.value }] }));
  const leftRevealStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, translateX.value) / TRIGGER_DISTANCE),
  }));
  const rightRevealStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, -translateX.value) / TRIGGER_DISTANCE),
  }));

  return (
    <View style={{ overflow: 'hidden' }}>
      {leftAction ? (
        <Animated.View
          style={[
            {
              position: 'absolute',
              left: 0,
              top: 0,
              bottom: 0,
              width: MAX_DRAG,
              backgroundColor: leftAction.color,
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.xs,
              paddingLeft: theme.spacing.lg,
            },
            leftRevealStyle,
          ]}>
          <Icon name={leftAction.icon} size={16} color={theme.colors.onAccent} />
          <Text variant="caption" style={{ color: theme.colors.onAccent }}>
            {leftAction.label}
          </Text>
        </Animated.View>
      ) : null}

      {rightAction ? (
        <Animated.View
          style={[
            {
              position: 'absolute',
              right: 0,
              top: 0,
              bottom: 0,
              width: MAX_DRAG,
              backgroundColor: rightAction.color,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: theme.spacing.xs,
              paddingRight: theme.spacing.lg,
            },
            rightRevealStyle,
          ]}>
          <Text variant="caption" style={{ color: theme.colors.onAccent }}>
            {rightAction.label}
          </Text>
          <Icon name={rightAction.icon} size={16} color={theme.colors.onAccent} />
        </Animated.View>
      ) : null}

      <GestureDetector gesture={pan}>
        <Animated.View style={[{ backgroundColor: background ?? theme.colors.card }, rowStyle]}>
          {children}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
