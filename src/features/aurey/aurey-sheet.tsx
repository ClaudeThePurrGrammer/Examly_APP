import { useEffect, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  Modal,
  Pressable,
  View,
  useWindowDimensions,
  type AccessibilityActionEvent,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { AureyMark } from '@/components/ui/aurey-mark';
import { hapticFor } from '@/components/ui/haptics';
import { GradientFill } from '@/components/ui/hero';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { AureyMetrics } from '@/constants/theme';
import { AureyChatView } from '@/features/aurey/aurey-chat-view';
import { useAureyPresence } from '@/features/aurey/aurey-presence';
import type { AureyScreenContext, AureyThreadScope } from '@/features/aurey/aurey.types';
import { QuickReveal, quickRevealDelay } from '@/features/aurey/quick-reveal';
import { useTheme } from '@/hooks/use-theme';

export type AureySheetProps = {
  visible: boolean;
  onClose: () => void;
  onExpand: () => void;
  /** Centre of the orb or bubble that opened this, in screen coordinates — the panel grows out of it. */
  originX: number;
  originY: number;
  /** Diameter of that orb or bubble (48 for the orb, 56 for the bubble); the morph starts at this size. */
  originSize?: number;
  scope: AureyThreadScope;
  screenContext: AureyScreenContext;
};

/** `over` is how far past the limit the finger is; the panel follows with diminishing returns. */
function rubberband(over: number, dimension: number, constant: number) {
  'worklet';
  return (over * dimension * constant) / (dimension + constant * over);
}

function clamp01(value: number) {
  'worklet';
  return Math.min(1, Math.max(0, value));
}

const dismissKeyboard = () => Keyboard.dismiss();
const tick = () => void hapticFor('selection');

/**
 * Aurey's quick panel: two heights (half and full), draggable between them,
 * dismissed by a fling or by pulling it low enough.
 *
 * Opening doesn't slide a sheet up from nowhere — the panel grows out of the
 * orb that was tapped (a green pill that stretches and turns into paper) and
 * collapses back into it on close. One shared value drives both: `openHeight`
 * is how tall the panel is, and the whole morph is derived from it, so a drag
 * that pulls the panel down towards zero turns back into the orb continuously
 * rather than as a separate animation.
 *
 * The panel is taller than the screen's full detent by `sheetOverscan` and
 * never changes height: it moves with `translateY`, and the extra rows are
 * what the rubber band reveals when it is pulled past full. Its content is the
 * one thing that is sized per frame (the chat's own bottom edge has to follow
 * the visible bottom), and only between the two detents.
 */
export function AureySheet({
  visible,
  onClose,
  onExpand,
  originX,
  originY,
  originSize = AureyMetrics.orb,
  scope,
  screenContext,
}: AureySheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const presence = useAureyPresence();
  const busy = presence?.busy ?? false;
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const halfHeight = Math.min(screenHeight * AureyMetrics.sheetHalfRatio, AureyMetrics.sheetHalfMax);
  const fullHeight = screenHeight * AureyMetrics.sheetFullRatio;
  const panelHeight = fullHeight + AureyMetrics.sheetOverscan;
  const midpoint = (halfHeight + fullHeight) / 2;

  /** Visible height of the panel: 0 (the orb), `halfHeight`, `fullHeight`, or past it while the band stretches. */
  const openHeight = useSharedValue(0);
  const dragStartHeight = useSharedValue(0);
  /** Reduced motion only: opacity of the panel and the veil, which replace every movement. */
  const fade = useSharedValue(0);

  // Adjusting state while rendering, rather than in an effect: each time the
  // sheet opens the cascade gets a new key and the height starts at "half".
  const [wasVisible, setWasVisible] = useState(false);
  const [entrance, setEntrance] = useState(0);
  const [isFull, setIsFull] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setEntrance((count) => count + 1);
      setIsFull(false);
    }
  }

  useEffect(() => {
    if (!visible) return;
    if (reducedMotion) {
      openHeight.set(halfHeight);
      fade.set(0);
      fade.set(withTiming(1, { duration: theme.motion.duration.reduced, easing: Easing.linear }));
      return;
    }
    openHeight.set(
      withTiming(halfHeight, {
        duration: theme.motion.duration.sheetOpen,
        easing: theme.motion.easing.drawer,
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const close = () => {
    if (reducedMotion) {
      fade.set(
        withTiming(0, { duration: theme.motion.duration.reduced, easing: Easing.linear }, (finished) => {
          if (finished) scheduleOnRN(onClose);
        }),
      );
      return;
    }
    openHeight.set(
      withTiming(
        0,
        { duration: theme.motion.duration.sheetClose, easing: theme.motion.easing.drawer },
        (finished) => {
          if (finished) scheduleOnRN(onClose);
        },
      ),
    );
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

  /** Settles on a detent from a handler, not from a finger: no velocity to carry. */
  const settleTo = (target: number) => {
    if (reducedMotion) {
      openHeight.set(withTiming(target, { duration: theme.motion.duration.reduced }));
      return;
    }
    openHeight.set(withSpring(target, { duration: theme.motion.settle.detent.duration, dampingRatio: 1 }));
  };

  const goFull = () => {
    if (openHeight.get() >= fullHeight - 1) return;
    settleTo(fullHeight);
    setIsFull(true);
  };

  const onHandleAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') {
      goFull();
    } else if (isFull) {
      settleTo(halfHeight);
      setIsFull(false);
    } else {
      close();
    }
  };

  // Plain numbers and presets for the worklets below: capturing `theme` itself
  // would copy the whole object (curves, type scale) to the UI thread.
  const reducedMs = theme.motion.duration.reduced;
  const detentSpring = theme.motion.settle.detent;
  const dismissSpring = theme.motion.settle.dismiss;
  const sheetRadius = theme.radius.sheet;

  const pan = Gesture.Pan()
    .activeOffsetY([-8, 8])
    .failOffsetX([-24, 24])
    .onStart(() => {
      dragStartHeight.set(openHeight.get());
      scheduleOnRN(dismissKeyboard);
    })
    .onChange((event) => {
      const raw = dragStartHeight.get() - event.translationY;
      const over = raw - fullHeight;
      // Past full the panel stretches with resistance; under reduced motion it just stops.
      openHeight.set(
        over > 0
          ? reducedMotion
            ? fullHeight
            : fullHeight + rubberband(over, AureyMetrics.rubberDimension, AureyMetrics.rubberConstant)
          : Math.max(0, raw),
      );
    })
    .onEnd((event) => {
      const height = openHeight.get();
      // Where the panel would coast to: a flick counts as much as the distance.
      const projected = height - event.velocityY * AureyMetrics.throwSeconds;

      if (event.velocityY > AureyMetrics.dismissVelocity || projected < halfHeight * 0.5) {
        const onDone = (finished?: boolean) => {
          'worklet';
          if (finished) scheduleOnRN(onClose);
        };
        openHeight.set(
          reducedMotion
            ? withTiming(0, { duration: reducedMs }, onDone)
            : withSpring(0, { ...dismissSpring, velocity: -event.velocityY }, onDone),
        );
        return;
      }

      const target =
        event.velocityY < AureyMetrics.expandVelocity || projected > midpoint ? fullHeight : halfHeight;
      // The one haptic of a drag: the notch catching, and only if it landed somewhere new.
      if (Math.abs(target - dragStartHeight.get()) > 1) scheduleOnRN(tick);
      scheduleOnRN(setIsFull, target === fullHeight);
      openHeight.set(
        reducedMotion
          ? withTiming(target, { duration: reducedMs })
          : withSpring(target, { ...detentSpring, velocity: -event.velocityY }),
      );
    });

  // Motion of the panel (opacity + transform) and its shape (corner radii) are separate styles on
  // separate views. The radii used to sit on the same view that clips its children (`overflow:
  // hidden`); on iOS the clip kept the radius of an intermediate frame (~180 pt, around morph 0.55),
  // so the header tile, the "Aurey" title, the context chip and the expand button were cut off along
  // that stale arc. Now only the background layer is rounded and nothing the student reads is clipped.
  const panelStyle = useAnimatedStyle(() => {
    const height = openHeight.get();
    const morph = clamp01(height / halfHeight);

    // Under reduced motion nothing travels or scales: the panel is where it
    // ends up and only fades.
    if (reducedMotion) {
      return { opacity: fade.get(), transform: [{ translateY: fullHeight - height }] };
    }

    // One uniform scale: with two different axes the corner radius would turn
    // elliptical and the orb would stop being a circle.
    const startScale = originSize / screenWidth;
    const restCentreY = screenHeight + AureyMetrics.sheetOverscan - panelHeight / 2;

    const translateY =
      (originY - restCentreY) * (1 - morph) +
      (fullHeight - halfHeight) * morph -
      Math.max(height - halfHeight, 0);
    const translateX = (originX - screenWidth / 2) * (1 - morph);
    const scale = startScale + (1 - startScale) * morph;

    return {
      // Starts invisible so the tall, thin not-yet-scaled panel is never seen;
      // for the first frames only the real orb is on screen.
      opacity: Math.min(1, morph / 0.15),
      transform: [{ translateX }, { translateY }, { scale }],
    };
  });

  const shapeStyle = useAnimatedStyle(() => {
    if (reducedMotion) {
      return {
        borderTopLeftRadius: sheetRadius,
        borderTopRightRadius: sheetRadius,
        borderBottomLeftRadius: 0,
        borderBottomRightRadius: 0,
      };
    }
    const morph = clamp01(openHeight.get() / halfHeight);
    const pill = Math.max(screenWidth, panelHeight) / 2;
    return {
      borderTopLeftRadius: pill * (1 - morph) + sheetRadius * morph,
      borderTopRightRadius: pill * (1 - morph) + sheetRadius * morph,
      borderBottomLeftRadius: pill * (1 - morph),
      borderBottomRightRadius: pill * (1 - morph),
    };
  });

  // The panel is born as the orb's green pill and turns into paper.
  const skinStyle = useAnimatedStyle(() => ({
    opacity: 1 - clamp01(clamp01(openHeight.get() / halfHeight) / 0.45),
  }));

  // The mark would vanish the instant the panel covers the orb; this one
  // fades out over the first quarter of the morph instead.
  const ghostStyle = useAnimatedStyle(() => ({
    opacity: 1 - clamp01(clamp01(openHeight.get() / halfHeight) / 0.25),
  }));

  const contentStyle = useAnimatedStyle(() => {
    const height = openHeight.get();
    return {
      height: Math.min(fullHeight, Math.max(halfHeight, height)),
      opacity: reducedMotion ? 1 : clamp01((clamp01(height / halfHeight) - 0.55) / 0.3),
    };
  });

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: clamp01(openHeight.get() / halfHeight) * (reducedMotion ? fade.get() : 1),
  }));

  const layout = reducedMotion
    ? undefined
    : LinearTransition.duration(theme.motion.duration.menu).easing(theme.motion.easing.out);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Animated.View style={[{ flex: 1, backgroundColor: theme.colors.scrim }, scrimStyle]}>
          <Pressable accessibilityLabel="Chiudi" onPress={close} style={{ flex: 1 }} />
        </Animated.View>

        <Animated.View
          accessibilityViewIsModal
          onAccessibilityEscape={close}
          style={[
            {
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: -AureyMetrics.sheetOverscan,
              height: panelHeight,
            },
            panelStyle,
          ]}>
          {/* Paper, border, shadow and the orb-green skin: the only rounded, clipping layer. */}
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                inset: 0,
                overflow: 'hidden',
                backgroundColor: theme.colors.background,
                borderTopWidth: theme.borderWidth.hairline,
                borderColor: theme.colors.border,
                boxShadow: theme.elevation.sheet,
              },
              shapeStyle,
            ]}>
            {reducedMotion ? null : (
              <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: 0 }, skinStyle]}>
                <GradientFill gradient={theme.hero.orb} />
              </Animated.View>
            )}
          </Animated.View>

          <Animated.View style={contentStyle}>
            <GestureDetector gesture={pan}>
              <View collapsable={false}>
                <View
                  accessible
                  accessibilityRole="adjustable"
                  accessibilityLabel="Altezza del foglio"
                  accessibilityValue={{ text: isFull ? 'piena' : 'mezza' }}
                  accessibilityActions={[
                    { name: 'increment', label: 'Espandi' },
                    { name: 'decrement', label: 'Riduci o chiudi' },
                  ]}
                  onAccessibilityAction={onHandleAction}
                  style={{ alignItems: 'center', paddingTop: 10, paddingBottom: theme.spacing.sm }}>
                  <View
                    style={{
                      width: 36,
                      height: 4,
                      borderRadius: 2,
                      backgroundColor: theme.colors.textSubtle,
                      opacity: 0.4,
                    }}
                  />
                </View>

                <QuickReveal
                  delay={quickRevealDelay(0)}
                  replayKey={entrance}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    minHeight: 40,
                    paddingHorizontal: 20,
                  }}>
                  <View style={{ width: AureyMetrics.headerTile, height: AureyMetrics.headerTile }}>
                    <View
                      style={{
                        width: AureyMetrics.headerTile,
                        height: AureyMetrics.headerTile,
                        borderRadius: theme.radius.dateBox,
                        overflow: 'hidden',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      <GradientFill gradient={theme.hero.orb} />
                      <AureyMark size={AureyMetrics.headerTileMark} color={theme.hero.on} thinking={busy} />
                    </View>
                  </View>

                  <Animated.View layout={layout} style={{ flex: 1 }}>
                    <Text style={theme.typeV2.sheetTitle}>Aurey</Text>
                    {busy ? (
                      <Text tone="muted" accessibilityLiveRegion="polite" style={theme.typeV2.eyebrow}>
                        sta scrivendo…
                      </Text>
                    ) : null}
                  </Animated.View>

                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel="Apri a schermo intero"
                    onPress={onExpand}
                    hitSlop={2}
                    style={{
                      width: AureyMetrics.expandButton,
                      height: AureyMetrics.expandButton,
                      borderRadius: theme.radius.pill,
                      backgroundColor: theme.colors.muted,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                    <Icon name="expand" size={18} color={theme.colors.textMuted} />
                  </PressableScale>
                </QuickReveal>
              </View>
            </GestureDetector>

            <View style={{ flex: 1 }}>
              <AureyChatView
                scope={scope}
                screenContext={screenContext}
                showsHeader={false}
                variant="sheet"
                entranceKey={entrance}
                onComposerFocus={goFull}
                onFirstSend={goFull}
                bottomInset={insets.bottom}
              />
            </View>
          </Animated.View>
        </Animated.View>

        {reducedMotion ? null : (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                left: originX - AureyMetrics.orbMark / 2,
                top: originY - AureyMetrics.orbMark / 2,
              },
              ghostStyle,
            ]}>
            <AureyMark size={AureyMetrics.orbMark} color={theme.hero.on} />
          </Animated.View>
        )}
      </GestureHandlerRootView>
    </Modal>
  );
}
