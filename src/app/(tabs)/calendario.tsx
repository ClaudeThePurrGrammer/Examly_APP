import { useBottomTabBarHeight } from 'expo-router/tabs';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';

import { ScreenScaffold } from '@/components/layout/screen-scaffold';
import { Badge } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { FadeIn } from '@/components/ui/fade-in';
import { AgendaSection, type AgendaDay } from '@/features/calendar/agenda-section';
import { RouteChart, type RouteDay } from '@/features/calendar/route-chart';
import { CalendarSkeleton } from '@/features/calendar/calendar-skeleton';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import { KIND_META } from '@/features/calendar/kind-meta';
import { useCalendarData } from '@/features/calendar/use-calendar-data';
import { useTheme } from '@/hooks/use-theme';
import { removeDeadline } from '@/services/semester.service';
import { removeLesson } from '@/services/lessons.service';
import { rescheduleSession } from '@/services/sessions.service';
import { removeTask, setTaskDone, updateTask } from '@/services/tasks.service';
import { buildEventsForRange, type CalendarEvent } from '@/services/calendar.service';
import type { ISODate } from '@/types';
import { addDays, formatDuration, formatExamDate, fromISODate, toISODate } from '@/utils/date';

type SheetState = { mode: 'detail'; event: CalendarEvent } | null;

/**
 * How far the route runs when there is no exam left to run to, and the most
 * it ever shows. Six weeks: past that a plan is a guess, not a schedule.
 */
const ROUTE_MAX_DAYS = 42;

export default function CalendarioScreen() {
  const tabBarHeight = useBottomTabBarHeight();
  const data = useCalendarData();

  const today = toISODate(new Date());
  const [selectedDate, setSelectedDate] = useState<ISODate>(today);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [refreshing, setRefreshing] = useState(false);

  // One period now, always: today to the horizon. The month and week views
  // this screen used to carry have moved into the Agenda's date sheet, where
  // the month grid does a job a tab-sized calendar never did — choosing where
  // to start reading from.
  const range = useMemo(
    () => ({ start: today, end: toISODate(addDays(new Date(), ROUTE_MAX_DAYS)) }),
    [today],
  );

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

  /** Minutes of study planned per day — the number behind the grid's wash. */
  const studyMinutesByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const event of events) {
      if (event.kind !== 'sessione') continue;
      map[event.date] = (map[event.date] ?? 0) + (event.durationMinutes ?? 0);
    }
    return map;
  }, [events]);

  /**
   * One entry per day from today to the last exam in range — or to the
   * horizon when there is no exam ahead. The chart stops at the exam because
   * that is what the route is *to*: bars continuing past it would say the
   * run keeps going when it doesn't.
   */
  const rangeEnd = range.end;
  const routeDays = useMemo<RouteDay[]>(() => {
    const examByDate = new Map<string, string>();
    for (const event of events) {
      if (event.kind === 'esame') examByDate.set(event.date, event.title);
    }
    const examDays = [...examByDate.keys()].sort();
    const stop = examDays.length > 0 ? examDays[examDays.length - 1] : rangeEnd;

    const out: RouteDay[] = [];
    let cursor = today;
    while (cursor <= stop && out.length < ROUTE_MAX_DAYS) {
      out.push({
        date: cursor,
        studyMinutes: studyMinutesByDate[cursor] ?? 0,
        examName: examByDate.get(cursor) ?? null,
      });
      cursor = toISODate(addDays(fromISODate(cursor) ?? new Date(), 1));
    }
    return out;
  }, [events, studyMinutesByDate, today, rangeEnd]);

  /**
   * The panel under the chart: one day, the one whose bar you tapped. Running
   * on into the days that follow would duplicate the Agenda page the card
   * itself opens, which is where the continuous list lives.
   */
  const agendaDays = useMemo<AgendaDay[]>(
    () => [
      {
        date: selectedDate,
        events: eventsByDate[selectedDate] ?? [],
        studyMinutes: studyMinutesByDate[selectedDate] ?? 0,
      },
    ],
    [selectedDate, eventsByDate, studyMinutesByDate],
  );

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
          // Stands in the calendar's own shapes rather than three generic
          // rows, so the page doesn't jump when the month arrives.
          <CalendarSkeleton />
        ) : data.error ? (
          <ErrorState onRetry={data.reload} />
        ) : (
          <>
            <FadeIn>
              <RouteChart
                days={routeDays}
                today={today}
                selectedDate={selectedDate}
                dailyMinutes={data.preferences.dailyMinutes}
                onSelectDate={setSelectedDate}
                onOpenAgenda={() => router.push('/agenda')}
              />
            </FadeIn>

            {/* A second `FadeIn` beside the first, not inside it: nested, the
                two entrances would compose and the page would rise twice as
                far on arrival. Keyed on the selected day, so tapping another
                bar replays this one alone — the day arrives instead of being
                swapped between two frames. */}
            <FadeIn key={selectedDate}>
              <AgendaSection
                days={agendaDays}
                today={today}
                tomorrow={tomorrowOf(today)}
                onOpen={(event) => setSheet({ mode: 'detail', event })}
                onCompleteTask={completeTask}
                onPostponeTask={postponeTask}
                onMoveSession={moveSessionToTomorrow}
                onAddEvent={() => router.push('/calendar-event/create')}
              />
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

