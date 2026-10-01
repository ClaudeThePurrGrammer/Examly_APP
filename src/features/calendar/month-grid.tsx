import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { EventDots } from '@/features/calendar/event-dots';
import { Card } from '@/components/ui/card';
import { useTheme } from '@/hooks/use-theme';
import type { CalendarEvent } from '@/services/calendar.service';
import type { ISODate } from '@/types';
import { formatExamDate, toISODate } from '@/utils/date';

export type MonthGridProps = {
  /** Any date within the month to display — only year/month are read. */
  monthDate: Date;
  selectedDate: ISODate;
  today: ISODate;
  eventsByDate: Record<ISODate, CalendarEvent[]>;
  onSelectDate: (date: ISODate) => void;
};

const WEEKDAY_HEADERS = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];

/** Complete Monday-first weeks covering the whole month, no partial rows. */
export function buildMonthWeeks(monthDate: Date): Date[][] {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const lastOfMonth = new Date(year, month + 1, 0);
  const leadingDays = (firstOfMonth.getDay() + 6) % 7;
  const trailingDays = 6 - ((lastOfMonth.getDay() + 6) % 7);

  const gridStart = new Date(year, month, 1 - leadingDays);
  const gridEnd = new Date(year, month, lastOfMonth.getDate() + trailingDays);

  const weeks: Date[][] = [];
  let cursor = gridStart;
  while (cursor <= gridEnd) {
    const week: Date[] = [];
    for (let i = 0; i < 7; i++) {
      week.push(cursor);
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}

/** Custom month grid — no third-party calendar library, full control of the planner feel. */
export function MonthGrid({ monthDate, selectedDate, today, eventsByDate, onSelectDate }: MonthGridProps) {
  const theme = useTheme();
  const weeks = buildMonthWeeks(monthDate);

  return (
    // The grid sits on a card of its own. Loose on the page the weeks had no
    // edge to belong to, and the whole month read as text that happened to
    // be arranged in columns.
    <Card style={{ gap: theme.spacing.xs, paddingHorizontal: theme.spacing.sm }}>
      <View style={{ flexDirection: 'row' }}>
        {WEEKDAY_HEADERS.map((label, index) => (
          <View key={index} style={{ flex: 1, alignItems: 'center', paddingVertical: theme.spacing.xs }}>
            <Text variant="label" tone="subtle">
              {label}
            </Text>
          </View>
        ))}
      </View>

      {weeks.map((week, weekIndex) => (
        <View key={weekIndex} style={{ flexDirection: 'row' }}>
          {week.map((day) => {
            const iso = toISODate(day);
            const inMonth = day.getMonth() === monthDate.getMonth();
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
                style={{ flex: 1, alignItems: 'center', paddingVertical: theme.spacing.xs, gap: 3 }}>
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: theme.radius.pill,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isSelected ? theme.colors.accent : 'transparent',
                    borderWidth: isToday && !isSelected ? theme.borderWidth.hairline : 0,
                    borderColor: theme.colors.accent,
                  }}>
                  <Text
                    variant="bodyMedium"
                    style={{
                      color: isSelected
                        ? theme.colors.onAccent
                        : inMonth
                          ? theme.colors.text
                          : theme.colors.textSubtle,
                    }}>
                    {day.getDate()}
                  </Text>
                </View>
                <EventDots events={eventsByDate[iso] ?? []} />
              </Pressable>
            );
          })}
        </View>
      ))}
    </Card>
  );
}
