import { Pressable, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { hapticFor } from '@/components/ui/haptics';
import { SwipeableRow } from '@/components/ui/swipeable-row';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import type { AgendaDay } from '@/features/calendar/agenda-section';
import { KIND_META } from '@/features/calendar/kind-meta';
import { useTheme } from '@/hooks/use-theme';
import type { CalendarEvent } from '@/services/calendar.service';
import type { ISODate } from '@/types';
import { WEEKDAY_LABELS, formatDuration, formatExamDate, weekdayOf } from '@/utils/date';

export type AgendaTimelineProps = {
  days: AgendaDay[];
  today: ISODate;
  tomorrow: ISODate;
  onOpen: (event: CalendarEvent) => void;
  onCompleteTask: (event: CalendarEvent) => void;
  onPostponeTask: (event: CalendarEvent) => void;
  onMoveSession: (event: CalendarEvent) => void;
};

/** The time column's width. Fixed, so every title in the list starts on the same line. */
const TIME_COLUMN = 44;

/** "Oggi · 1 ottobre", "Domani · 2 ottobre", "Sab 3 ottobre". */
function headingFor(date: ISODate, today: ISODate, tomorrow: ISODate): string {
  if (date === today) return `Oggi · ${formatExamDate(date)}`;
  if (date === tomorrow) return `Domani · ${formatExamDate(date)}`;
  return `${WEEKDAY_LABELS[weekdayOf(date)]} ${formatExamDate(date)}`;
}

function subtitleFor(event: CalendarEvent): string | null {
  const parts: string[] = [];
  if (event.subtitle) parts.push(event.subtitle);
  if (event.kind === 'lezione' && event.endTime) parts.push(`fino alle ${event.endTime}`);
  if (event.kind === 'sessione' && event.durationMinutes) {
    parts.push(formatDuration(event.durationMinutes));
  }
  return parts.length > 0 ? parts.join(' · ') : null;
}

/**
 * The agenda as a single run of days, written as a timetable rather than a
 * stack of cards: a time column on the left, a coloured rule for the kind,
 * then the event. Hairlines between rows and nothing else — on a page that is
 * nothing but list, a card around every row turns reading it into counting
 * boxes.
 *
 * It is deliberately not `AgendaSection`, which is the same data inside cards
 * and belongs under the route chart, where a card separates it from the chart
 * above. Here there is nothing to separate from.
 */
export function AgendaTimeline({
  days,
  today,
  tomorrow,
  onOpen,
  onCompleteTask,
  onPostponeTask,
  onMoveSession,
}: AgendaTimelineProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();

  // Completing or postponing something takes a row out of the middle of the
  // list; without this the rows below jump up by their own height.
  const layout = reducedMotion
    ? undefined
    : LinearTransition.springify()
        .damping(theme.motion.spring.smooth.damping)
        .stiffness(theme.motion.spring.smooth.stiffness)
        .mass(theme.motion.spring.smooth.mass);

  return (
    <View style={{ gap: theme.spacing.xl }}>
      {days.map((day) => (
        <Animated.View key={day.date} layout={layout} style={{ gap: theme.spacing.sm }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'baseline',
              gap: theme.spacing.sm,
            }}>
            <Text
              variant="label"
              tone={day.date === today ? 'default' : 'subtle'}
              style={{ textTransform: 'uppercase', flex: 1 }}
              numberOfLines={1}>
              {headingFor(day.date, today, tomorrow)}
            </Text>
            {day.studyMinutes > 0 ? (
              <Text variant="caption" tone="accent">
                {formatDuration(day.studyMinutes)}
              </Text>
            ) : null}
          </View>

          {day.events.length === 0 ? (
            <View style={{ paddingVertical: theme.spacing.md }}>
              <Text variant="body" tone="subtle">
                Niente in programma.
              </Text>
            </View>
          ) : (
            day.events.map((event, index) => {
              const rule = KIND_META[event.kind].tint(theme).color;
              const subtitle = subtitleFor(event);

              const row = (
                accessibilityActions?: { name: string; label: string }[],
                onAccessibilityAction?: (name: string) => void,
              ) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${event.title}${subtitle ? `, ${subtitle}` : ''}`}
                  accessibilityActions={accessibilityActions}
                  onAccessibilityAction={
                    onAccessibilityAction
                      ? (nativeEvent) => onAccessibilityAction(nativeEvent.nativeEvent.actionName)
                      : undefined
                  }
                  onPress={() => onOpen(event)}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    gap: theme.spacing.lg,
                    paddingVertical: theme.spacing.md,
                    borderTopWidth: index > 0 ? theme.borderWidth.hairline : 0,
                    borderTopColor: theme.colors.border,
                    opacity: pressed ? 0.6 : 1,
                  })}>
                  <Text
                    variant="caption"
                    tone="subtle"
                    style={{ width: TIME_COLUMN, paddingTop: 2 }}
                    numberOfLines={1}>
                    {event.startTime ?? '—'}
                  </Text>
                  <View style={{ width: 3, borderRadius: 2, backgroundColor: rule }} />
                  <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                    <Text variant="bodyMedium">{event.title}</Text>
                    {subtitle ? (
                      <Text variant="body" tone="muted">
                        {subtitle}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              );

              if (event.kind === 'task') {
                return (
                  <SwipeableRow
                    key={event.id}
                    background={theme.colors.background}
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
                      color: theme.colors.warm,
                      haptic: 'postponed',
                      onTrigger: () => onPostponeTask(event),
                    }}>
                    {row(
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
                    background={theme.colors.background}
                    rightAction={{
                      label: 'Sposta a domani',
                      icon: 'clock',
                      color: theme.colors.warm,
                      haptic: 'postponed',
                      onTrigger: () => onMoveSession(event),
                    }}>
                    {row([{ name: 'postpone', label: 'Sposta a domani' }], () => {
                      void hapticFor('postponed');
                      onMoveSession(event);
                    })}
                  </SwipeableRow>
                );
              }

              return <View key={event.id}>{row()}</View>;
            })
          )}
        </Animated.View>
      ))}
    </View>
  );
}
