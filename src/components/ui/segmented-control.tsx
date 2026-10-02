import { Pressable, View, type GestureResponderEvent } from 'react-native';

import { Text } from '@/components/ui/text';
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
        gap: 3,
      }}>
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
              backgroundColor: active ? theme.colors.accent : pressed ? theme.colors.card : 'transparent',
            })}>
            <Text variant="bodyMedium" style={{ color: active ? theme.colors.onAccent : theme.colors.text }}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
