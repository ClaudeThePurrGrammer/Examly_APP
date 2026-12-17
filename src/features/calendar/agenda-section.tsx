import { View } from 'react-native';

import { Card } from '@/components/ui/card';
import { CalendarEventRow } from '@/components/ui/calendar-event';
import { EmptyState } from '@/components/ui/empty-state';
import { hapticFor } from '@/components/ui/haptics';
import { SwipeableRow } from '@/components/ui/swipeable-row';
import { Text } from '@/components/ui/text';
import { CoffeeBreakMark } from '@/features/calendar/coffee-break-mark';
import { KIND_META } from '@/features/calendar/kind-meta';
import { EMPTY } from '@/constants/copy';
import { useTheme } from '@/hooks/use-theme';
import type { CalendarEvent } from '@/services/calendar.service';
import type { ISODate } from '@/types';
import { WEEKDAY_LABELS, formatDuration, formatExamDate, weekdayOf } from '@/utils/date';

export type AgendaDay = {
  date: ISODate;
  events: CalendarEvent[];
  /** Minutes of study planned that day — shown beside the heading. */
  studyMinutes: number;
};

export type AgendaSectionProps = {
  days: AgendaDay[];
  today: ISODate;
  tomorrow: ISODate;
  onOpen: (event: CalendarEvent) => void;
  onCompleteTask: (event: CalendarEvent) => void;
  onPostponeTask: (event: CalendarEvent) => void;
  onMoveSession: (event: CalendarEvent) => void;
  onAddEvent: () => void;
};

/** "Oggi · 1 ottobre", "Domani · 2 ottobre", "Ven 3 ottobre". */
function headingFor(date: ISODate, today: ISODate, tomorrow: ISODate): string {
  if (date === today) return `Oggi · ${formatExamDate(date)}`;
  if (date === tomorrow) return `Domani · ${formatExamDate(date)}`;
  return `${WEEKDAY_LABELS[weekdayOf(date)]} ${formatExamDate(date)}`;
}

/**
 * The days below the grid, one after another.
 *
 * It used to be a single day — whichever one you had tapped — so finding out
 * what the week held meant tapping through it a square at a time, and the
 * answer to "when am I free?" was never on screen. Now the selected day opens
 * the list and the days that follow run on underneath it, to the end of the
 * period shown above. Empty days are skipped rather than printed as rows of
 * nothing; the one exception is the selected day itself, which keeps its
 * heading and says plainly that there is nothing on it, because a day you
 * deliberately tapped disappearing would read as a bug.
 */
export function AgendaSection({
  days,
  today,
  tomorrow,
  onOpen,
  onCompleteTask,
  onPostponeTask,
  onMoveSession,
  onAddEvent,
}: AgendaSectionProps) {
  const theme = useTheme();

  return (
    <View style={{ gap: theme.spacing.xl }}>
      {days.map((day) => (
        <View key={day.date} style={{ gap: theme.spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: theme.spacing.sm }}>
            <Text
              variant="label"
              tone="subtle"
              style={{ textTransform: 'uppercase', flex: 1 }}
              numberOfLines={1}>
              {headingFor(day.date, today, tomorrow)}
            </Text>
            {/* The same number the wash in the grid is drawn from, written
                out. The colour tells you a day is heavy; this says how much. */}
            {day.studyMinutes > 0 ? (
              <Text variant="caption" tone="accent">
                {formatDuration(day.studyMinutes)} di studio
              </Text>
            ) : null}
          </View>

          {day.events.length === 0 ? (
            <Card>
              <EmptyState
                compact
                mark={<CoffeeBreakMark />}
                title={EMPTY.day.title}
                description={EMPTY.day.description}
                actionLabel={EMPTY.day.action}
                onAction={onAddEvent}
              />
            </Card>
          ) : (
            <Card padded={false} style={{ overflow: 'hidden' }}>
              {day.events.map((event, index) => {
                const meta = KIND_META[event.kind];
                const tint = meta.tint(theme);

                const buildRow = (
                  accessibilityActions?: { name: string; label: string }[],
                  onAccessibilityAction?: (name: string) => void,
                ) => (
                  <CalendarEventRow
                    icon={meta.icon}
                    iconColor={tint.color}
                    iconBackground={tint.background}
                    title={event.title}
                    subtitle={event.subtitle}
                    startTime={event.startTime}
                    endTime={event.endTime}
                    durationMinutes={event.durationMinutes}
                    showDivider={index > 0}
                    onPress={() => onOpen(event)}
                    accessibilityActions={accessibilityActions}
                    onAccessibilityAction={
                      onAccessibilityAction
                        ? (nativeEvent) => onAccessibilityAction(nativeEvent.nativeEvent.actionName)
                        : undefined
                    }
                  />
                );

                if (event.kind === 'task') {
                  return (
                    <SwipeableRow
                      key={event.id}
                      leftAction={{
                        label: 'Completa',
                        icon: 'check',
                        color: theme.colors.success,
                        haptic: 'completed',
                        onTrigger: () => onCompleteTask(event),
                      }}
                      rightAction={{
                        label: 'Rimanda',
                        icon: 'clock',
                        // Same warm family as Home's plan rows: one meaning,
                        // one colour, wherever you postpone.
                        color: theme.colors.warm,
                        haptic: 'postponed',
                        onTrigger: () => onPostponeTask(event),
                      }}>
                      {buildRow(
                        [
                          { name: 'complete', label: 'Completa' },
                          { name: 'postpone', label: 'Rimanda' },
                        ],
                        (name) => {
                          if (name === 'complete') {
                            void hapticFor('completed');
                            onCompleteTask(event);
                          }
                          if (name === 'postpone') {
                            void hapticFor('postponed');
                            onPostponeTask(event);
                          }
                        },
                      )}
                    </SwipeableRow>
                  );
                }

                if (event.kind === 'sessione' && event.editable) {
                  return (
                    <SwipeableRow
                      key={event.id}
                      rightAction={{
                        label: 'Sposta a domani',
                        icon: 'clock',
                        color: theme.colors.warm,
                        haptic: 'postponed',
                        onTrigger: () => onMoveSession(event),
                      }}>
                      {buildRow([{ name: 'postpone', label: 'Sposta a domani' }], () => {
                        void hapticFor('postponed');
                        onMoveSession(event);
                      })}
                    </SwipeableRow>
                  );
                }

                return <View key={event.id}>{buildRow()}</View>;
              })}
            </Card>
          )}
        </View>
      ))}
    </View>
  );
}
