import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

export type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  /**
   * `content` (default) sizes itself to what's inside, up to 85% — right
   * for a short form or a menu. `expandable` gives the sheet two fixed
   * heights the student can drag between, for content worth reading at
   * length without leaving the screen underneath.
   */
  sizing?: 'content' | 'expandable';
  /**
   * `confirm` is the board's confirmation sheet (Impostazioni): no header row,
   * cross or divider, the title sits in the body, softer shadow, 260 ms scrim.
   * The other sheets keep the header with its close button.
   */
  variant?: 'default' | 'confirm';
  children: React.ReactNode;
};

const DISMISS_VELOCITY = 900;
const DISMISS_DRAG_RATIO = 0.3;
/** Fast upward flick past this opens the expandable sheet to full height. */
const EXPAND_VELOCITY = -900;
const HALF_RATIO = 0.55;
const FULL_RATIO = 0.92;

/**
 * A minimal, self-styled bottom sheet built on RN's core `Modal` — no
 * third-party sheet library, so nothing here can be out of step with the
 * design system's own radius, spacing and hairline borders. The slide-in
 * and slide-out are a Reanimated spring/timing (not the Modal's own linear
 * `slide` animation) driven entirely off the `visible` prop, so it animates
 * the same way whether the student drags the handle or a caller closes the
 * sheet programmatically (e.g. right after saving a form) — the Modal
 * itself only unmounts once the exit animation has actually finished.
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  sizing = 'content',
  variant = 'default',
  children,
}: BottomSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const reducedMotion = useReducedMotion();

  const expandable = sizing === 'expandable';
  const halfHeight = windowHeight * HALF_RATIO;
  const fullHeight = windowHeight * FULL_RATIO;
  // An expandable sheet is always `fullHeight` tall and hides the surplus
  // below the screen, so half ↔ full is a transform, never a re-layout.
  const restingY = expandable ? fullHeight - halfHeight : 0;

  // Fully off-screen: for a content-sized sheet `maxHeight: 85%` is always
  // less than the window height, and an expandable one is exactly as tall
  // as `fullHeight`.
  const translateY = useSharedValue(windowHeight);
  const dragStartY = useSharedValue(0);
  // Confirm sheets fade their scrim on its own 260 ms clock, not along the
  // 420 ms slide, as on the board.
  const scrim = useSharedValue(0);
  const [modalVisible, setModalVisible] = useState(visible);
  const confirm = variant === 'confirm';

  useEffect(() => {
    scrim.value = withTiming(visible ? 1 : 0, {
      duration: reducedMotion ? theme.motion.duration.reduced : theme.motion.duration.sheetClose,
      easing: Easing.out(Easing.quad),
    });
    if (visible) {
      setModalVisible(true);
      translateY.value = reducedMotion
        ? withTiming(restingY, { duration: theme.motion.duration.fast })
        : withTiming(restingY, { duration: theme.motion.duration.sheet, easing: theme.motion.easing.drawer });
      return;
    }
    translateY.value = withTiming(
      windowHeight,
      { duration: reducedMotion ? theme.motion.duration.fast : theme.motion.duration.base },
      (finished) => {
        if (finished) runOnJS(setModalVisible)(false);
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const settle = (target: number) => {
    'worklet';
    translateY.value = reducedMotion
      ? withTiming(target, { duration: theme.motion.duration.fast })
      : withTiming(target, { duration: theme.motion.duration.sheet, easing: theme.motion.easing.drawer });
  };

  const pan = Gesture.Pan()
    .onStart(() => {
      dragStartY.value = translateY.value;
    })
    .onChange((event) => {
      // Dragging up past the resting point only does something on an
      // expandable sheet; a content-sized one stops there.
      const minY = expandable ? 0 : restingY;
      translateY.value = Math.max(minY, dragStartY.value + event.translationY);
    })
    .onEnd((event) => {
      const draggedFar = translateY.value > restingY + windowHeight * DISMISS_DRAG_RATIO;
      if (event.velocityY > DISMISS_VELOCITY || draggedFar) {
        runOnJS(onClose)();
        return;
      }
      if (!expandable) {
        settle(restingY);
        return;
      }
      // Snap to whichever of the two heights is nearer, letting a flick win.
      const midpoint = restingY / 2;
      const goFull = event.velocityY < EXPAND_VELOCITY || translateY.value < midpoint;
      settle(goFull ? 0 : restingY);
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: confirm
      ? scrim.value
      : 1 - Math.min(1, Math.max(0, translateY.value - restingY) / (windowHeight - restingY)),
  }));

  return (
    <Modal
      visible={modalVisible}
      animationType="none"
      transparent
      onRequestClose={onClose}
      statusBarTranslucent>
      <Animated.View style={[{ flex: 1, backgroundColor: theme.colors.scrim }, backdropStyle]}>
        <Pressable accessibilityLabel="Chiudi" onPress={onClose} style={{ flex: 1 }} />
      </Animated.View>
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            ...(expandable ? { height: fullHeight } : { maxHeight: '85%' as const }),
            backgroundColor: theme.colors.card,
            borderTopLeftRadius: theme.radius.sheet,
            borderTopRightRadius: theme.radius.sheet,
            ...(confirm
              ? { boxShadow: theme.elevation.sheetSoft }
              : {
                  borderWidth: theme.borderWidth.hairline,
                  borderColor: theme.colors.border,
                  borderBottomWidth: 0,
                }),
          },
          sheetStyle,
        ]}>
        <GestureDetector gesture={pan}>
          <View
            style={{
              width: 36,
              height: 4,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.border,
              alignSelf: 'center',
              // Confirm: 10 above, 10 below (board: padding-top 10, margin-bottom 10).
              marginTop: confirm ? 10 : theme.spacing.sm,
            }}
          />
        </GestureDetector>

        {confirm ? null : (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: theme.spacing.xl,
              paddingTop: theme.spacing.md,
              paddingBottom: theme.spacing.md,
              borderBottomWidth: theme.borderWidth.hairline,
              borderBottomColor: theme.colors.border,
            }}>
            <Text variant="heading" style={{ flex: 1 }}>
              {title}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Chiudi" onPress={onClose} hitSlop={12}>
              <Icon name="close" size={20} color={theme.colors.textSubtle} />
            </Pressable>
          </View>
        )}

        <ScrollView
          keyboardShouldPersistTaps="handled"
          // An expandable sheet is taller than its half height, so the
          // surplus has to be padded away or the content ends up hidden
          // below the screen edge at rest.
          style={expandable ? { flex: 1 } : undefined}
          contentContainerStyle={
            confirm
              ? {
                  paddingTop: 10,
                  paddingHorizontal: theme.spacing.xl,
                  // 32 on the board; never under the home indicator.
                  paddingBottom: Math.max(32, insets.bottom),
                  gap: 6,
                }
              : {
                  padding: theme.spacing.xl,
                  paddingBottom: theme.spacing.xl + insets.bottom,
                  gap: theme.spacing.lg,
                }
          }>
          {confirm ? (
            <Text accessibilityRole="header" style={{ ...theme.typeV2.metric, lineHeight: 26 }}>
              {title}
            </Text>
          ) : null}
          {children}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}
