import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { EventDots } from '@/features/calendar/event-dots';
import { useTheme } from '@/hooks/use-theme';
import type { CalendarEvent } from '@/services/calendar.service';
import type { ISODate } from '@/types';
import { addDays, formatExamDate, fromISODate, toISODate } from '@/utils/date';

export type WeekStripProps = {
  /** Monday of the week to display. */
  weekStart: ISODate;
  selectedDate: ISODate;
  today: ISODate;
  eventsByDate: Record<ISODate, CalendarEvent[]>;
  onSelectDate: (date: ISODate) => void;
};

const WEEKDAY_HEADERS = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];

export function WeekStrip({ weekStart, selectedDate, today, eventsByDate, onSelectDate }: WeekStripProps) {
  const theme = useTheme();
  const start = fromISODate(weekStart) ?? new Date();
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));

  return (
    <View style={{ flexDirection: 'row' }}>
      {days.map((day, index) => {
        const iso = toISODate(day);
        const isToday = iso === today;
        const isSelected = iso === selectedDate;
        const eventCount = (eventsByDate[iso] ?? []).length;

        return (
          <Pressable
            key={iso}
            onPress={() => onSelectDate(iso)}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${formatExamDate(iso)}${isToday ? ', oggi' : ''}${eventCount > 0 ? `, ${eventCount} ${eventCount === 1 ? 'evento' : 'eventi'}` : ''}`}
            style={{ flex: 1, alignItems: 'center', gap: theme.spacing.xs, paddingVertical: theme.spacing.sm }}>
            <Text variant="label" tone="subtle">
              {WEEKDAY_HEADERS[index]}
            </Text>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: theme.radius.base,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isSelected ? theme.colors.accent : 'transparent',
                borderWidth: isToday && !isSelected ? theme.borderWidth.hairline : 0,
                borderColor: theme.colors.accent,
              }}>
              <Text
                variant="bodyMedium"
                style={{ color: isSelected ? theme.colors.onAccent : theme.colors.text }}>
                {day.getDate()}
              </Text>
            </View>
            <EventDots events={eventsByDate[iso] ?? []} />
          </Pressable>
        );
      })}
    </View>
  );
}
