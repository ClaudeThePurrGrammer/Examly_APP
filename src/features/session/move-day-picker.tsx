import { View } from 'react-native';

import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import type { ISODate } from '@/types';
import { WEEKDAY_LABELS, addDays, formatExamDate, fromISODate, toISODate, weekdayOf } from '@/utils/date';

const DAYS_SHOWN = 5;

/** Five consecutive days from `from`, as ISO dates. */
export function moveDaysFrom(from: ISODate): ISODate[] {
  const start = fromISODate(from) ?? new Date();
  return Array.from({ length: DAYS_SHOWN }, (_, i) => toISODate(addDays(start, i)));
}

/** Five equal day tiles: moving a session is almost always "a day or two later", so no calendar is needed. */
export function MoveDayPicker({
  days,
  value,
  onChange,
}: {
  days: ISODate[];
  value: ISODate | null;
  onChange: (date: ISODate) => void;
}) {
  const theme = useTheme();

  return (
    <View style={{ flexDirection: 'row', gap: theme.spacing.sm }} accessibilityRole="radiogroup">
      {days.map((day) => {
        const selected = day === value;
        return (
          <PressableScale
            key={day}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={formatExamDate(day)}
            haptic="selection"
            onPress={() => onChange(day)}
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
            <Text style={theme.typeV2.meta} tone={selected ? 'onAccent' : 'muted'}>
              {WEEKDAY_LABELS[weekdayOf(day)]}
            </Text>
            <Text style={theme.typeV2.metric} tone={selected ? 'onAccent' : 'default'}>
              {Number(day.slice(8, 10))}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}
