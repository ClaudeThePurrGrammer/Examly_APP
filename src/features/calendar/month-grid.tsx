import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { EventDots } from '@/features/calendar/event-dots';
import { Card } from '@/components/ui/card';
import { useTheme } from '@/hooks/use-theme';
import type { CalendarEvent } from '@/services/calendar.service';
import type { ISODate } from '@/types';
import { formatDuration, formatExamDate, toISODate } from '@/utils/date';

export type MonthGridProps = {
  /** Any date within the month to display — only year/month are read. */
  monthDate: Date;
  selectedDate: ISODate;
  today: ISODate;
  eventsByDate: Record<ISODate, CalendarEvent[]>;
  onSelectDate: (date: ISODate) => void;
  /** Minutes of study planned per day — what the cell's wash is drawn from. */
  studyMinutesByDate: Record<ISODate, number>;
  /** The student's daily budget: the point at which a day reads as full. */
  dailyMinutes: number;
  /** Days holding an exam. They get the accent, because they are the only fixed deadline in the month. */
  examDates: Set<ISODate>;
  /**
   * Drops the card around the grid. Inside the Agenda's date sheet the sheet
   * is already a raised surface, and a card on top of it reads as a panel
   * floating inside a panel.
   */
  flat?: boolean;
};

/**
 * How full a day looks, from the minutes planned on it. The floor matters:
 * below it, twenty minutes of study would be a wash too faint to see, and a
 * day with *something* on it must never look like an empty one.
 */
export function loadOpacity(minutes: number, dailyMinutes: number): number {
  if (minutes <= 0) return 0;
  const ratio = dailyMinutes > 0 ? Math.min(minutes / dailyMinutes, 1) : 1;
  return 0.35 + ratio * 0.65;
}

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
export function MonthGrid({
  monthDate,
  selectedDate,
  today,
  eventsByDate,
  onSelectDate,
  studyMinutesByDate,
  dailyMinutes,
  examDates,
  flat = false,
}: MonthGridProps) {
  const theme = useTheme();
  const weeks = buildMonthWeeks(monthDate);
  // The grid sits on a card of its own. Loose on the page the weeks had no
  // edge to belong to, and the whole month read as text that happened to be
  // arranged in columns. On a sheet that reasoning doesn't apply: the sheet
  // is the edge.
  const Container = flat ? View : Card;

  return (
    <Container style={{ gap: theme.spacing.xs, paddingHorizontal: theme.spacing.sm }}>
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
            const studyMinutes = studyMinutesByDate[iso] ?? 0;
            const load = loadOpacity(studyMinutes, dailyMinutes);
            const isExam = examDates.has(iso);

            return (
              <Pressable
                key={iso}
                onPress={() => onSelectDate(iso)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${formatExamDate(iso)}${isToday ? ', oggi' : ''}${isExam ? ', esame' : ''}${studyMinutes > 0 ? `, ${formatDuration(studyMinutes)} di studio` : ''}${eventCount > 0 ? `, ${eventCount} ${eventCount === 1 ? 'evento' : 'eventi'}` : ''}`}
                style={{ flex: 1, alignItems: 'center', paddingVertical: theme.spacing.xs, gap: 3 }}>
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: theme.radius.pill,
                    alignItems: 'center',
                    justifyContent: 'center',
                    // Clipped, so the load wash below keeps the pill's shape.
                    overflow: 'hidden',
                    backgroundColor: isSelected ? theme.colors.accent : 'transparent',
                    borderWidth: isToday && !isSelected ? theme.borderWidth.hairline : 0,
                    borderColor: theme.colors.accent,
                  }}>
                  {/* How much study is planned on this day, as a wash behind
                      the number. A separate layer rather than a computed
                      colour: opacity carries the amount, so the hue stays the
                      palette's own in both themes and there is no hex maths
                      that could drift from the tokens. */}
                  {!isSelected && load > 0 ? (
                    <View
                      style={[
                        StyleSheet.absoluteFill,
                        { backgroundColor: theme.colors.accentMuted, opacity: load },
                      ]}
                    />
                  ) : null}
                  <Text
                    variant="bodyMedium"
                    style={{
                      color: isSelected
                        ? theme.colors.onAccent
                        : isExam
                          ? theme.colors.accent
                          : inMonth
                            ? theme.colors.text
                            : theme.colors.textSubtle,
                      // An exam is the one date in the month you cannot move.
                      // It gets weight as well as colour, so it reads before
                      // anything else in the grid.
                      ...(isExam && !isSelected ? { fontFamily: theme.fontFamily.semibold } : null),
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
    </Container>
  );
}
