import { View } from 'react-native';

import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { formatDuration } from '@/utils/date';

export const START_DURATIONS = [15, 25, 45, 60];

/** Four equal tiles in one row: the choice is small enough to see at once, no scrolling. */
export function StartDurationPicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (minutes: number) => void;
}) {
  const theme = useTheme();

  return (
    <View style={{ flexDirection: 'row', gap: theme.spacing.sm }} accessibilityRole="radiogroup">
      {START_DURATIONS.map((minutes) => {
        const selected = value === minutes;
        return (
          <PressableScale
            key={minutes}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={formatDuration(minutes)}
            haptic="selection"
            onPress={() => onChange(minutes)}
            style={{
              flex: 1,
              alignItems: 'center',
              paddingVertical: theme.spacing.md,
              borderRadius: theme.radius.base,
              borderWidth: theme.borderWidth.hairline,
              borderColor: selected ? theme.colors.accentFill : theme.colors.border,
              backgroundColor: selected ? theme.colors.accentFill : theme.colors.card,
              boxShadow: selected ? theme.elevation.primary : theme.elevation.card,
            }}>
            <Text style={theme.typeV2.metric} tone={selected ? 'onAccent' : 'default'}>
              {minutes < 60 ? minutes : 1}
            </Text>
            <Text style={theme.typeV2.meta} tone={selected ? 'onAccent' : 'muted'}>
              {minutes < 60 ? 'min' : 'ora'}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}
