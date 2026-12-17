import { Pressable } from 'react-native';

import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';

export type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  /**
   * Opt-in. `outlined` is Aurey's suggestion chip: a 1 pt border on the card
   * surface, 14/14 type, instead of the filled wash. Default is unchanged.
   */
  variant?: 'filled' | 'outlined';
};

/** Single- or multi-select token: a filled pill, selected state carried by the accent wash. */
export function Chip({ label, selected, onPress, variant = 'filled' }: ChipProps) {
  const theme = useTheme();
  const outlined = variant === 'outlined';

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
        // Outlined: 7 + the 1 pt border keeps the board's 36 pt height.
        paddingVertical: outlined ? 7 : theme.spacing.sm,
        paddingHorizontal: outlined ? 14 : theme.spacing.lg,
        borderRadius: theme.radius.pill,
        borderWidth: outlined ? theme.borderWidth.hairline : 0,
        borderColor: theme.colors.border,
        backgroundColor: outlined
          ? pressed
            ? theme.colors.muted
            : theme.colors.card
          : selected
            ? theme.colors.accentMuted
            : pressed
              ? theme.colors.grouped
              : theme.colors.muted,
      })}>
      <Text
        variant="caption"
        style={[
          outlined ? theme.typeV2.bodySmall : null,
          { color: selected ? theme.colors.accent : theme.colors.text },
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}
