import { Pressable } from 'react-native';

import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

/** Single- or multi-select token: a filled pill, selected state carried by the accent wash. */
export function Chip({ label, selected, onPress }: ChipProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      // Visual height is ~36px (caption line-height + vertical padding) —
      // vertical hitSlop alone clears the 44px floor without eating into
      // the row-gap between adjacent chips horizontally.
      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
      android_ripple={{ color: theme.colors.accentMuted }}
      style={({ pressed }) => ({
        paddingVertical: theme.spacing.sm,
        paddingHorizontal: theme.spacing.lg,
        borderRadius: theme.radius.pill,
        borderWidth: 0,
        backgroundColor: selected
          ? theme.colors.accentMuted
          : pressed
            ? theme.colors.grouped
            : theme.colors.muted,
      })}>
      <Text variant="caption" style={{ color: selected ? theme.colors.accent : theme.colors.text }}>
        {label}
      </Text>
    </Pressable>
  );
}
