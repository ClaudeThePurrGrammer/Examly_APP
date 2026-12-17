import { useBottomTabBarHeight } from 'expo-router/tabs';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenScaffold } from '@/components/layout/screen-scaffold';
import { Badge } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmSheet } from '@/components/ui/confirm-sheet';
import { SceneState } from '@/components/ui/scene-state';
import { FadeIn } from '@/components/ui/fade-in';
import { type AgendaDay } from '@/features/calendar/agenda-section';
import { AgendaTimeline } from '@/features/calendar/agenda-timeline';
import { RouteChart, type RouteDay } from '@/features/calendar/route-chart';
import { RouteSkeleton } from '@/features/calendar/calendar-skeleton';
import { FreeDayCard } from '@/features/calendar/free-day-card';
import { dayHeading, routeEyebrow } from '@/features/calendar/route-chart-model';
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
/** Space the failure scene keeps under its copy: the tab bar plus Aurey's bubble (board: 140). */
const SCENE_BOTTOM_INSET = 140;

export default function CalendarioScreen() {
  const tabBarHeight = useBottomTabBarHeight();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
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

  // The confirmation lives in the detail sheet (see `DetailBody`); this only
  // runs once it is confirmed.
  const deleteEvent = async (event: CalendarEvent) => {
    if (event.kind === 'scadenza') await removeDeadline(event.refId);
    if (event.kind === 'lezione') await removeLesson(event.refId);
    if (event.kind === 'task') await removeTask(event.refId);
    await afterDelete();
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

  // The failure takes the whole screen (green scene, title kept, no back), so
  // it is returned here and never rendered inside the scaffold's scroll — a
  // `flex: 1` scene inside a ScrollView has no height to fill. Data that is
  // already on screen stays if only a refocus reload failed.
  const hasData =
    data.exams.length +
      data.deadlines.length +
      data.lessons.length +
      data.tasks.length +
      data.sessions.length >
    0;
  if (data.error && !data.loading && !hasData) {
    return (
      <SceneState
        kind="error"
        onRetry={data.reload}
        title="Calendario"
        hideBack
        bottomInset={SCENE_BOTTOM_INSET}
      />
    );
  }

  const selectedEvents = eventsByDate[selectedDate] ?? [];
  const tomorrow = tomorrowOf(today);

  return (
    <ScreenScaffold
      eyebrow={data.loading ? undefined : routeEyebrow(routeDays)}
      title="Calendario"
      titleStyle={theme.typeV2.pageTitle}
      bottomInset={tabBarHeight}
      onRefresh={onRefresh}
      refreshing={refreshing}
      // The board's column: 9 pt under the status bar, 14 between blocks.
      contentContainerStyle={{ paddingTop: insets.top + 9, gap: theme.spacing.section }}
      headerActions={
        // 4 pt: centres the 44 pt-high button on the 52 pt eyebrow + title block.
        <View style={{ marginTop: 4 }}>
          <IconButton
            icon="plus"
            label="Aggiungi evento"
            size={20}
            diameter={44}
            strokeWidth={1.9}
            onPress={() => router.push('/calendar-event/create')}
          />
        </View>
      }>
      {data.loading ? (
        <RouteSkeleton />
      ) : (
        <>
          <FadeIn delay={60}>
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
                swapped between two frames. The board's panel rise is its
                own: 240 ms, 8 pt. */}
          <FadeIn key={selectedDate} delay={40} duration={240} drift={8}>
            {selectedEvents.length === 0 ? (
              <FreeDayCard
                heading={dayHeading(selectedDate, today, tomorrow)}
                onAdd={() => router.push('/calendar-event/create')}
              />
            ) : (
              <View style={{ gap: 10 }}>
                <Text
                  numberOfLines={1}
                  style={{
                    ...theme.typeV2.sectionLabel,
                    color: theme.colors.textSubtle,
                    textTransform: 'uppercase',
                  }}>
                  {dayHeading(selectedDate, today, tomorrow)}
                </Text>
                <Card v2>
                  <AgendaTimeline
                    hideHeading
                    days={agendaDays}
                    today={today}
                    tomorrow={tomorrow}
                    onOpen={(event) => {
                      if (event.kind === 'sessione') {
                        router.push({ pathname: '/session/[sessionId]', params: { sessionId: event.refId } });
                      } else if (event.kind === 'esame') {
                        router.push({ pathname: '/exam/[examId]', params: { examId: event.refId } });
                      } else {
                        setSheet({ mode: 'detail', event });
                      }
                    }}
                    onCompleteTask={completeTask}
                    onPostponeTask={postponeTask}
                    onMoveSession={moveSessionToTomorrow}
                  />
                </Card>
              </View>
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
            onDelete={() => deleteEvent(sheet.event)}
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
  onDelete: () => void | Promise<void>;
  onGoToExam: (examId: string) => void;
  onGoToSession: (sessionId: string) => void;
}) {
  const theme = useTheme();
  // Lives inside the detail sheet on purpose: a second Modal rendered beside
  // the first would be presented from under it on iOS.
  const [confirming, setConfirming] = useState(false);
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
            <Button label="Elimina" variant="danger" icon="trash" onPress={() => setConfirming(true)} />
          </View>
        </View>
      )}

      <ConfirmSheet
        visible={confirming}
        onClose={() => setConfirming(false)}
        title="Eliminare questo evento?"
        description={`"${event.title}" verrà rimosso dal calendario.`}
        confirmLabel="Elimina"
        onConfirm={() => void onDelete()}
      />
    </View>
  );
}
