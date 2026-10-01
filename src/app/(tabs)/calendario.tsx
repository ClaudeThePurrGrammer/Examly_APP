import { useBottomTabBarHeight } from 'expo-router/tabs';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { ScreenScaffold } from '@/components/layout/screen-scaffold';
import { Badge } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { CalendarEventRow } from '@/components/ui/calendar-event';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FadeIn } from '@/components/ui/fade-in';
import { hapticFor } from '@/components/ui/haptics';
import { Icon, type IconName } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SkeletonList } from '@/components/ui/skeleton';
import { SwipeableRow } from '@/components/ui/swipeable-row';
import { Text } from '@/components/ui/text';
import { KIND_META } from '@/features/calendar/kind-meta';
import { buildMonthWeeks, MonthGrid } from '@/features/calendar/month-grid';
import { useCalendarData } from '@/features/calendar/use-calendar-data';
import { WeekStrip } from '@/features/calendar/week-strip';
import { EMPTY } from '@/constants/copy';
import { useTheme } from '@/hooks/use-theme';
import { removeDeadline } from '@/services/semester.service';
import { removeLesson } from '@/services/lessons.service';
import { rescheduleSession } from '@/services/sessions.service';
import { removeTask, setTaskDone, updateTask } from '@/services/tasks.service';
import { buildEventsForRange, type CalendarEvent } from '@/services/calendar.service';
import type { ISODate } from '@/types';
import {
  addDays,
  formatDuration,
  formatExamDate,
  formatMonthYear,
  fromISODate,
  startOfWeek,
  toISODate,
} from '@/utils/date';

type ViewMode = 'mese' | 'settimana';

type SheetState = { mode: 'detail'; event: CalendarEvent } | null;

/**
 * The month/week steppers. Deliberately not `IconButton`: that one is the
 * accent-washed circle for a screen's actions, and two of them either side
 * of a date read as two primary buttons. These are quiet 32pt glyphs.
 */
function PeriodButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      android_ripple={{ color: theme.colors.accentMuted, radius: 18 }}
      style={({ pressed }) => ({
        width: 34,
        height: 34,
        borderRadius: theme.radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.5 : 1,
      })}>
      <Icon name={icon} size={18} color={theme.colors.textMuted} />
    </Pressable>
  );
}

export default function CalendarioScreen() {
  const theme = useTheme();
  const tabBarHeight = useBottomTabBarHeight();
  const data = useCalendarData();

  const today = toISODate(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>('mese');
  const [visibleMonth, setVisibleMonth] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState<ISODate>(today);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [refreshing, setRefreshing] = useState(false);

  const range = useMemo(() => {
    if (viewMode === 'mese') {
      const weeks = buildMonthWeeks(visibleMonth);
      return { start: toISODate(weeks[0][0]), end: toISODate(weeks[weeks.length - 1][6]) };
    }
    const weekStart = startOfWeek(selectedDate);
    const weekEnd = toISODate(addDays(fromISODate(weekStart) ?? new Date(), 6));
    return { start: weekStart, end: weekEnd };
  }, [viewMode, visibleMonth, selectedDate]);

  const events = useMemo(
    () =>
      buildEventsForRange(
        range.start,
        range.end,
        {
          exams: data.exams,
          deadlines: data.deadlines,
          lessons: data.lessons,
          tasks: data.tasks,
          courses: data.courses,
          topics: data.topics,
          sessions: data.sessions,
          preferences: data.preferences,
        },
        today,
      ),
    [
      range,
      data.exams,
      data.deadlines,
      data.lessons,
      data.tasks,
      data.courses,
      data.topics,
      data.sessions,
      data.preferences,
      today,
    ],
  );

  const eventsByDate = useMemo(() => {
    const map: Record<ISODate, CalendarEvent[]> = {};
    for (const event of events) {
      (map[event.date] ??= []).push(event);
    }
    return map;
  }, [events]);

  const selectedDayEvents = eventsByDate[selectedDate] ?? [];

  const selectDate = (date: ISODate) => {
    setSelectedDate(date);
    const picked = fromISODate(date);
    if (viewMode === 'mese' && picked && picked.getMonth() !== visibleMonth.getMonth()) {
      setVisibleMonth(picked);
    }
  };

  const changeViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    if (mode === 'mese') {
      setVisibleMonth(fromISODate(selectedDate) ?? new Date());
    }
  };

  const shiftMonth = (delta: number) => {
    const next = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + delta, 1);
    setVisibleMonth(next);
    setSelectedDate(toISODate(next));
  };

  const shiftWeek = (delta: number) => {
    const next = addDays(fromISODate(selectedDate) ?? new Date(), delta * 7);
    setSelectedDate(toISODate(next));
  };

  const closeSheet = () => setSheet(null);

  const afterDelete = async () => {
    closeSheet();
    await data.reload();
  };

  const handleDelete = (event: CalendarEvent) => {
    Alert.alert('Eliminare questo evento?', `"${event.title}" verrà rimosso dal calendario.`, [
      { text: 'Annulla', style: 'cancel' },
      {
        text: 'Elimina',
        style: 'destructive',
        onPress: async () => {
          if (event.kind === 'scadenza') await removeDeadline(event.refId);
          if (event.kind === 'lezione') await removeLesson(event.refId);
          if (event.kind === 'task') await removeTask(event.refId);
          await afterDelete();
        },
      },
    ]);
  };

  const goToExam = (examId: string) => {
    closeSheet();
    router.push({ pathname: '/exam/[examId]', params: { examId } });
  };

  const goToSession = (sessionId: string) => {
    closeSheet();
    router.push({ pathname: '/session/[sessionId]', params: { sessionId } });
  };

  const tomorrowOf = (date: ISODate): ISODate => toISODate(addDays(fromISODate(date) ?? new Date(), 1));

  const completeTask = async (event: CalendarEvent) => {
    await setTaskDone(event.refId, true);
    await data.reload();
  };

  const postponeTask = async (event: CalendarEvent) => {
    await updateTask(event.refId, { title: event.title, date: tomorrowOf(event.date) });
    await data.reload();
  };

  const moveSessionToTomorrow = async (event: CalendarEvent) => {
    await rescheduleSession(event.refId, tomorrowOf(event.date));
    await data.reload();
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await data.reload();
    setRefreshing(false);
  };

  return (
    <ScreenScaffold
      title="Calendario"
      bottomInset={tabBarHeight}
      onRefresh={onRefresh}
      refreshing={refreshing}
      headerActions={
        <IconButton
          icon="plus"
          label="Aggiungi evento"
          onPress={() => router.push('/calendar-event/create')}
        />
      }>
      {data.loading ? (
          <SkeletonList rows={3} />
        ) : data.error ? (
          <ErrorState onRetry={data.reload} />
        ) : (
          <>
            {/* View switch and period navigation share one line. They used
                to be two full-width rows — a segmented control, then two
                42pt circles with the month stranded between them — which
                spent a sixth of the screen on chrome before showing a single
                date. */}
            <SegmentedControl
              accessibilityLabel="Vista calendario"
              options={[
                { value: 'mese', label: 'Mese' },
                { value: 'settimana', label: 'Settimana' },
              ]}
              value={viewMode}
              onChange={changeViewMode}
            />

            {/* The arrows sit beside the period they move, not beside the
                view switch: next to the segmented control they looked like
                they stepped through *that*. The two 42pt accent circles this
                replaces also read as two primary actions flanking a date. */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: theme.spacing.sm,
                marginTop: -theme.spacing.sm,
              }}>
              <Text variant="body" style={{ ...theme.typeScale.title3, flex: 1 }}>
                {viewMode === 'mese'
                  ? formatMonthYear(visibleMonth)
                  : `Settimana del ${formatExamDate(range.start)}`}
              </Text>
              <PeriodButton
                icon="chevron-left"
                label="Periodo precedente"
                onPress={() => (viewMode === 'mese' ? shiftMonth(-1) : shiftWeek(-1))}
              />
              <PeriodButton
                icon="chevron-right"
                label="Periodo successivo"
                onPress={() => (viewMode === 'mese' ? shiftMonth(1) : shiftWeek(1))}
              />
            </View>

            {viewMode === 'mese' ? (
              <MonthGrid
                monthDate={visibleMonth}
                selectedDate={selectedDate}
                today={today}
                eventsByDate={eventsByDate}
                onSelectDate={selectDate}
              />
            ) : (
              <WeekStrip
                weekStart={range.start}
                selectedDate={selectedDate}
                today={today}
                eventsByDate={eventsByDate}
                onSelectDate={selectDate}
              />
            )}

            <FadeIn style={{ gap: theme.spacing.md }}>
              {/* The date itself, not "Oggi" with a calendar glyph: once you
                  move around the month the heading has to say *which* day
                  you're looking at. Today keeps its word, in front. */}
              <Text variant="label" tone="subtle" style={{ textTransform: 'uppercase' }}>
                {selectedDate === today
                  ? `Oggi · ${formatExamDate(selectedDate)}`
                  : formatExamDate(selectedDate)}
              </Text>

              {selectedDayEvents.length === 0 ? (
                <Card>
                  <EmptyState
                    compact
                    title={EMPTY.day.title}
                    description={EMPTY.day.description}
                    actionLabel={EMPTY.day.action}
                    onAction={() => router.push('/calendar-event/create')}
                  />
                </Card>
              ) : (
                <Card padded={false} style={{ overflow: 'hidden' }}>
                  {selectedDayEvents.map((event, index) => {
                    const buildRow = (
                      accessibilityActions?: { name: string; label: string }[],
                      onAccessibilityAction?: (name: string) => void,
                    ) => (
                      <CalendarEventRow
                        icon={KIND_META[event.kind].icon}
                        iconColor={KIND_META[event.kind].tint(theme).color}
                        iconBackground={KIND_META[event.kind].tint(theme).background}
                        title={event.title}
                        subtitle={event.subtitle}
                        startTime={event.startTime}
                        endTime={event.endTime}
                        durationMinutes={event.durationMinutes}
                        showDivider={index > 0}
                        onPress={() => setSheet({ mode: 'detail', event })}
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
                            onTrigger: () => completeTask(event),
                          }}
                          rightAction={{
                            label: 'Rimanda',
                            icon: 'clock',
                            // Same warm family as Home's plan rows: one
                            // meaning, one colour, wherever you postpone.
                            color: theme.colors.warm,
                            haptic: 'postponed',
                            onTrigger: () => postponeTask(event),
                          }}>
                          {buildRow(
                            [
                              { name: 'complete', label: 'Completa' },
                              { name: 'postpone', label: 'Rimanda' },
                            ],
                            (name) => {
                              if (name === 'complete') {
                                void hapticFor('completed');
                                completeTask(event);
                              }
                              if (name === 'postpone') {
                                void hapticFor('postponed');
                                postponeTask(event);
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
                            onTrigger: () => moveSessionToTomorrow(event),
                          }}>
                          {buildRow([{ name: 'postpone', label: 'Sposta a domani' }], () => {
                            void hapticFor('postponed');
                            moveSessionToTomorrow(event);
                          })}
                        </SwipeableRow>
                      );
                    }

                    return <View key={event.id}>{buildRow()}</View>;
                  })}
                </Card>
              )}
            </FadeIn>
          </>
        )}

      <BottomSheet visible={sheet !== null} onClose={closeSheet} title={sheetTitle(sheet)}>
        {sheet ? (
          <DetailBody
            event={sheet.event}
            onEdit={() => {
              closeSheet();
              router.push({
                pathname: '/calendar-event/edit/[refId]',
                params: { refId: sheet.event.refId, kind: sheet.event.kind },
              });
            }}
            onDelete={() => handleDelete(sheet.event)}
            onGoToExam={goToExam}
            onGoToSession={goToSession}
          />
        ) : null}
      </BottomSheet>
    </ScreenScaffold>
  );
}

function sheetTitle(sheet: SheetState): string {
  if (sheet === null) return '';
  return KIND_META[sheet.event.kind].label;
}

function DetailBody({
  event,
  onEdit,
  onDelete,
  onGoToExam,
  onGoToSession,
}: {
  event: CalendarEvent;
  onEdit: () => void;
  onDelete: () => void;
  onGoToExam: (examId: string) => void;
  onGoToSession: (sessionId: string) => void;
}) {
  const theme = useTheme();
  const meta = KIND_META[event.kind];
  const timeLabel = event.startTime
    ? event.endTime
      ? `${event.startTime}–${event.endTime}`
      : event.startTime
    : event.durationMinutes
      ? formatDuration(event.durationMinutes)
      : null;

  return (
    <View style={{ gap: theme.spacing.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
        <Icon name={meta.icon} size={18} color={theme.colors.accent} />
        <Badge label={meta.label} tone={meta.badgeTone} />
      </View>

      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="heading">{event.title}</Text>
        {event.subtitle ? (
          <Text variant="body" tone="muted">
            {event.subtitle}
          </Text>
        ) : null}
        <Text variant="body" tone="muted">
          {formatExamDate(event.date)}
          {timeLabel ? ` · ${timeLabel}` : ''}
        </Text>
      </View>

      {event.kind === 'esame' ? (
        <Button label="Vai al dettaglio esame" icon="exam" onPress={() => onGoToExam(event.refId)} />
      ) : event.kind === 'sessione' ? (
        event.editable ? (
          <Button label="Apri sessione" icon="play" onPress={() => onGoToSession(event.refId)} />
        ) : (
          <Button label="Vai al dettaglio esame" icon="exam" onPress={() => onGoToExam(event.refId)} />
        )
      ) : (
        <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
          <View style={{ flex: 1 }}>
            <Button label="Modifica" variant="secondary" onPress={onEdit} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Elimina" variant="danger" icon="trash" onPress={onDelete} />
          </View>
        </View>
      )}
    </View>
  );
}

