import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type SegmentedControlOption<T extends string> = {
  value: T;
  label: string;
};

export type SegmentedControlProps<T extends string> = {
  options: SegmentedControlOption<T>[];
  value: T;
  onChange: (value: T) => void;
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
            onPress={() => onChange(option.value)}
            android_ripple={{ color: theme.colors.accentMuted }}
            style={({ pressed }) => ({
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: theme.spacing.sm,
              borderRadius: theme.radius.pill,
              backgroundColor: active
                ? theme.colors.accent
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
  );
}
