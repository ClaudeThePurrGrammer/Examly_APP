import { useEffect, useState } from 'react';
import { Pressable, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

export type SegmentedControlOption<T extends string> = {
  value: T;
  label: string;
};

/** Where on screen the segment was touched, in window coordinates. */
export type PressOrigin = { x: number; y: number };

export type SegmentedControlProps<T extends string> = {
  options: SegmentedControlOption<T>[];
  value: T;
  /**
   * The second argument is where the finger landed. Impostazioni' appearance
   * switch uses it to start the light/dark change from the segment you
   * actually pressed; a caller that doesn't care simply declares one
   * parameter and never sees it.
   */
  onChange: (value: T, origin: PressOrigin) => void;
  /** Accessible label for the whole group, e.g. "Aspetto". */
  accessibilityLabel: string;
};

const SEGMENT_GAP = 3;

/**
 * Single-select row of segments inside one track, both capsules. The active
 * segment gets a solid accent fill.
 *
 * The track has no hairline in the light theme: with two concentric pills
 * and only a few points between them, a border gives the accent thumb a
 * line to crowd against, and the whole control reads as squeezed. The dark
 * theme keeps it — same rule as `Surface`, where a shadow can't do the job.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();

  // The accent thumb is one view that slides to the chosen segment, so a change reads as the same
  // control moving, not two buttons swapping colour. Segments are equal width (`flex: 1`).
  const count = options.length;
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const [rowWidth, setRowWidth] = useState(0);
  const segmentWidth = rowWidth > 0 ? (rowWidth - SEGMENT_GAP * (count - 1)) / count : 0;
  const thumbX = useSharedValue(0);
  const placed = useSharedValue(false);
  useEffect(() => {
    if (segmentWidth === 0) return;
    const target = activeIndex * (segmentWidth + SEGMENT_GAP);
    if (!placed.get() || reducedMotion) {
      thumbX.set(target); // first layout: put it there, no slide from the corner
      placed.set(true);
      return;
    }
    thumbX.set(withTiming(target, { duration: theme.motion.duration.pill, easing: theme.motion.easing.out }));
  }, [activeIndex, segmentWidth, reducedMotion, placed, thumbX, theme.motion]);
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: thumbX.get() }] }));

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={{
        flexDirection: 'row',
        backgroundColor: theme.colors.muted,
        borderRadius: theme.radius.pill,
        borderWidth: theme.isDark ? theme.borderWidth.hairline : 0,
        borderColor: theme.colors.border,
        padding: 4,
      }}>
      <View
        style={{ flexDirection: 'row', gap: SEGMENT_GAP }}
        onLayout={(event: LayoutChangeEvent) => setRowWidth(event.nativeEvent.layout.width)}>
        {segmentWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 0,
                width: segmentWidth,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.accent,
              },
              thumbStyle,
            ]}
          />
        ) : null}
        {options.map((option) => {
          const active = option.value === value;

          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={option.label}
              onPress={(event: GestureResponderEvent) =>
                onChange(option.value, {
                  x: event.nativeEvent.pageX,
                  y: event.nativeEvent.pageY,
                })
              }
              android_ripple={{ color: theme.colors.accentMuted }}
              style={({ pressed }) => ({
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                paddingVertical: theme.spacing.sm,
                borderRadius: theme.radius.pill,
                backgroundColor: active
                  ? segmentWidth > 0
                    ? 'transparent'
                    : theme.colors.accent
                  : pressed
                    ? theme.colors.card
                    : 'transparent',
              })}>
              <Text
                variant="bodyMedium"
                style={{ color: active ? theme.colors.onAccent : theme.colors.text }}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
