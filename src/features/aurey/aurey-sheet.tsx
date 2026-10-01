import { useEffect, useState } from 'react';
import { BackHandler, Modal, Pressable, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import { Material } from '@/components/ui/material';
import { PressableScale } from '@/components/ui/pressable-scale';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { AureyChatView } from '@/features/aurey/aurey-chat-view';
import type { AureyScreenContext, AureyThreadScope } from '@/features/aurey/aurey.types';
import { useTheme } from '@/hooks/use-theme';

export type AureySheetProps = {
  visible: boolean;
  onClose: () => void;
  onExpand: () => void;
  /** Centre of the bubble that opened this, in screen coordinates — the panel grows out of it. */
  originX: number;
  originY: number;
  scope: AureyThreadScope;
  screenContext: AureyScreenContext;
};

const HALF_RATIO = 0.55;
const FULL_RATIO = 0.92;
const DISMISS_VELOCITY = 900;
const EXPAND_VELOCITY = -900;

/**
 * Aurey's panel: two heights (half and full), draggable between them,
 * swipe-down or Android back to dismiss.
 *
 * Opening doesn't slide a sheet up from nowhere — the panel grows out of
 * the bubble that was tapped (scale + opacity + corner radius, from that
 * exact point on screen) and collapses back into it on close. One shared
 * value drives both: `openHeight` is how tall the panel is, and the morph
 * is derived from it, so a drag that pulls the panel down towards zero
 * turns back into the bubble continuously rather than as a separate
 * animation.
 *
 * Everything animated is transform + opacity (plus the corner radius, which
 * repaints but never re-lays-out): the panel keeps a fixed height and moves
 * with `translateY` instead of animating `height`, so no frame costs a
 * layout pass.
 */
export function AureySheet({
  visible,
  onClose,
  onExpand,
  originX,
  originY,
  scope,
  screenContext,
}: AureySheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const halfHeight = screenHeight * HALF_RATIO;
  const fullHeight = screenHeight * FULL_RATIO;
  const midpoint = (halfHeight + fullHeight) / 2;

  /** Visible height of the panel: 0 (in the bubble), halfHeight, or fullHeight. */
  const openHeight = useSharedValue(0);
  const dragStartHeight = useSharedValue(halfHeight);
  const [everOpened, setEverOpened] = useState(false);

  // The bubble's centre, captured as plain numbers for the worklets below.
  const origin = useSharedValue({ x: originX, y: originY });
  useEffect(() => {
    origin.value = { x: originX, y: originY };
  }, [originX, originY, origin]);

  useEffect(() => {
    if (!visible) return;
    setEverOpened(true);
    openHeight.value = reducedMotion
      ? withTiming(halfHeight, { duration: theme.motion.duration.fast })
      : withSpring(halfHeight, theme.motion.spring.smooth);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const close = () => {
    openHeight.value = withTiming(0, { duration: theme.motion.duration.base }, (finished) => {
      if (finished) runOnJS(onClose)();
    });
  };

  useEffect(() => {
    if (!visible) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const pan = Gesture.Pan()
    .onStart(() => {
      dragStartHeight.value = openHeight.value;
    })
    .onChange((event) => {
      openHeight.value = Math.min(fullHeight, Math.max(0, dragStartHeight.value - event.translationY));
    })
    .onEnd((event) => {
      if (event.velocityY > DISMISS_VELOCITY || openHeight.value < halfHeight * 0.5) {
        openHeight.value = withTiming(0, { duration: theme.motion.duration.base }, (finished) => {
          if (finished) runOnJS(onClose)();
        });
        return;
      }
      const target = event.velocityY < EXPAND_VELOCITY || openHeight.value > midpoint ? fullHeight : halfHeight;
      openHeight.value = reducedMotion
        ? withTiming(target, { duration: theme.motion.duration.fast })
        : withSpring(target, theme.motion.spring.smooth);
    });

  const panelStyle = useAnimatedStyle(() => {
    // 0 while the panel still reads as the bubble, 1 once it's a sheet.
    const morph = interpolate(openHeight.value, [0, halfHeight], [0, 1], Extrapolation.CLAMP);

    // Where the panel's own centre sits when it isn't transformed at all.
    const restCentreX = screenWidth / 2;
    const restCentreY = screenHeight - fullHeight / 2;

    // Under reduced motion nothing travels or scales: the panel simply
    // fades in at its final position.
    if (reducedMotion) {
      return {
        opacity: morph,
        transform: [{ translateY: fullHeight - openHeight.value }],
        borderTopLeftRadius: theme.radius.sheet,
        borderTopRightRadius: theme.radius.sheet,
        borderBottomLeftRadius: 0,
        borderBottomRightRadius: 0,
      };
    }

    const translateY = interpolate(
      morph,
      [0, 1],
      [origin.value.y - restCentreY, fullHeight - openHeight.value],
    );
    const translateX = interpolate(morph, [0, 1], [origin.value.x - restCentreX, 0]);
    const scale = interpolate(morph, [0, 1], [56 / screenWidth, 1]);
    const radius = interpolate(morph, [0, 1], [screenWidth / 2, theme.radius.sheet]);

    return {
      opacity: interpolate(morph, [0, 0.35], [0, 1], Extrapolation.CLAMP),
      transform: [{ translateX }, { translateY }, { scale }],
      borderTopLeftRadius: radius,
      borderTopRightRadius: radius,
      borderBottomLeftRadius: interpolate(morph, [0, 1], [screenWidth / 2, 0]),
      borderBottomRightRadius: interpolate(morph, [0, 1], [screenWidth / 2, 0]),
    };
  });

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(openHeight.value, [0, halfHeight], [0, 1], Extrapolation.CLAMP),
  }));

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <Animated.View style={[{ flex: 1, backgroundColor: theme.colors.scrim }, scrimStyle]}>
        <Pressable accessibilityLabel="Chiudi" onPress={close} style={{ flex: 1 }} />
      </Animated.View>

      <Animated.View
        style={[
          {
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: fullHeight,
            overflow: 'hidden',
          },
          panelStyle,
        ]}>
        <Material style={{ flex: 1 }}>
          <GestureDetector gesture={pan}>
            <View
              style={{
                alignItems: 'center',
                paddingTop: theme.spacing.sm,
                paddingBottom: theme.spacing.xs,
              }}>
              <View
                style={{
                  width: 36,
                  height: 4,
                  borderRadius: theme.radius.sm,
                  backgroundColor: theme.colors.border,
                }}
              />
            </View>
          </GestureDetector>

          <View style={{ flex: 1 }}>
            {everOpened ? (
              <AureyChatView
                scope={scope}
                screenContext={screenContext}
                onExpand={onExpand}
                bottomInset={insets.bottom}
              />
            ) : null}
          </View>

          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Chiudi"
            onPress={close}
            hitSlop={10}
            style={{
              position: 'absolute',
              top: theme.spacing.sm,
              right: theme.spacing.lg,
              padding: theme.spacing.xs,
            }}>
            <Icon name="close" size={18} color={theme.colors.textSubtle} />
          </PressableScale>
        </Material>
      </Animated.View>
    </Modal>
  );
}
