import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

export type FlowShellProps = {
  /** 0..1: how far along the steps the student is. */
  progress: number;
  onClose: () => void;
  /** No X: the flow cannot be left from here (a step the app requires). */
  hideClose?: boolean;
  /** Label of the progress bar for screen readers, e.g. "Passo 2 di 4". */
  progressLabel?: string;
  /** Changes with the step: the new step's content rises into place instead of replacing the old one in place. */
  stepKey?: string;
  children: ReactNode;
  /** A `FlowFooter`, pinned under the scrolling content. */
  footer?: ReactNode;
};

/**
 * The frame of a step-by-step flow, after a Duolingo lesson: an X and a thick progress bar on top, one
 * thing to do in the middle, and the call to action pinned at the bottom.
 */
export function FlowShell({
  progress,
  onClose,
  hideClose = false,
  progressLabel,
  stepKey,
  children,
  footer,
}: FlowShellProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    // The footer is pinned, so the keyboard would cover it: shrinking the whole screen keeps it reachable.
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          paddingTop: insets.top + 8,
          paddingHorizontal: 20,
          paddingBottom: 12,
        }}>
        {hideClose ? null : (
          <IconButton icon="close" label="Chiudi" tone="neutral" size={20} diameter={44} onPress={onClose} />
        )}
        <FlowProgress value={progress} label={progressLabel} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 20,
          paddingTop: 12,
          // Without a pinned footer nothing else clears the home indicator.
          paddingBottom: 28 + (footer ? 0 : insets.bottom),
        }}>
        <StepTransition key={stepKey}>{children}</StepTransition>
      </ScrollView>

      {footer}
    </KeyboardAvoidingView>
  );
}

/**
 * One step's content. The shell mounts it again for every step, so it fades in and rises a few points: a
 * change of step reads as a new card arriving, not as the old one swapped in place. Short, because a flow
 * is walked in a few seconds; with reduced motion it only fades.
 */
function StepTransition({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const enter = useSharedValue(0);

  useEffect(() => {
    enter.set(
      withTiming(1, {
        duration: reducedMotion ? theme.motion.duration.reduced : 240,
        easing: theme.motion.easing.out,
      }),
    );
  }, [reducedMotion, enter, theme.motion.duration.reduced, theme.motion.easing.out]);

  const style = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: reducedMotion ? 0 : (1 - enter.value) * 12 }],
  }));

  return <Animated.View style={[{ flexGrow: 1, gap: 20 }, style]}>{children}</Animated.View>;
}

/**
 * The thick bar. The fill is a full-width rounded bar that slides in from the left, so only `transform`
 * animates; the lighter stripe on it is what makes it read as a filled tube.
 */
function FlowProgress({ value, label }: { value: number; label?: string }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const clamped = Math.min(1, Math.max(0, value));
  const [width, setWidth] = useState(0);
  const progress = useSharedValue(clamped);

  useEffect(() => {
    progress.set(withTiming(clamped, { duration: reducedMotion ? 0 : 420, easing: theme.motion.easing.out }));
  }, [clamped, reducedMotion, progress, theme.motion.easing.out]);

  const fillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (progress.value - 1) * width }] }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{
        flex: 1,
        height: 16,
        borderRadius: 8,
        overflow: 'hidden',
        backgroundColor: theme.tactile.idleFace,
      }}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: 8, backgroundColor: theme.colors.accentFill },
          fillStyle,
        ]}>
        <View
          style={{
            position: 'absolute',
            top: 4,
            left: 8,
            right: 8,
            height: 4,
            borderRadius: 2,
            backgroundColor: 'rgba(255,255,255,0.3)',
          }}
        />
      </Animated.View>
    </View>
  );
}

export type FlowFooterProps = {
  /** `good` is the green panel of a step that worked, `problem` the warm one of a step that did not. */
  tone?: 'plain' | 'good' | 'problem';
  title?: string;
  message?: string;
  children: ReactNode;
};

/**
 * The pinned bottom of a step. Plain, it only holds the call to action; as a panel it also says how the
 * step went, and rises into place when it appears (give it a `key` to replay that when the step changes).
 */
export function FlowFooter({ tone = 'plain', title, message, children }: FlowFooterProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const enter = useSharedValue(tone === 'plain' || reducedMotion ? 1 : 0);

  useEffect(() => {
    if (tone === 'plain') return;
    enter.set(withTiming(1, { duration: reducedMotion ? 150 : 320, easing: theme.motion.easing.drawer }));
  }, [tone, reducedMotion, enter, theme.motion.easing.drawer]);

  const rise = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateY: reducedMotion ? 0 : (1 - enter.value) * 28 }],
  }));

  const panel = tone !== 'plain';
  const accent = tone === 'problem' ? theme.colors.warm : theme.colors.accent;

  return (
    <Animated.View
      style={[
        {
          gap: 12,
          paddingTop: 16,
          paddingHorizontal: 20,
          paddingBottom: 16 + insets.bottom,
          backgroundColor: tone === 'good' ? theme.tactile.goodFill : theme.colors.background,
          borderTopWidth: theme.borderWidth.hairline,
          borderTopColor: panel ? 'transparent' : theme.colors.border,
        },
        tone === 'problem' && { backgroundColor: theme.colors.background },
        rise,
      ]}>
      {title ? (
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {tone === 'good' ? (
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: theme.colors.accentFill,
                }}>
                <Icon name="check" size={16} color={theme.colors.onAccentFill} strokeWidth={2.4} />
              </View>
            ) : null}
            <Text
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
              style={{ ...theme.typeV2.sheetTitle, color: accent, flex: 1 }}>
              {title}
            </Text>
          </View>
          {message ? (
            <Text style={{ ...theme.typeV2.bodySmall, color: theme.colors.textMuted }}>{message}</Text>
          ) : null}
        </View>
      ) : null}
      {children}
    </Animated.View>
  );
}
