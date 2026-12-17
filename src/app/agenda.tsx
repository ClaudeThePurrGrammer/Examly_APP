import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenScaffold } from '@/components/layout/screen-scaffold';
import { SceneState } from '@/components/ui/scene-state';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { FadeIn } from '@/components/ui/fade-in';
import { AgendaSkeleton } from '@/features/agenda/agenda-skeleton';
import { UndoToast } from '@/features/agenda/undo-toast';
import type { AgendaDay } from '@/features/calendar/agenda-section';
import { AgendaTimeline } from '@/features/calendar/agenda-timeline';
import { DayStrip, type DayStripEntry } from '@/features/calendar/day-strip';
import { StartDateSheet } from '@/features/calendar/start-date-sheet';
import { useCalendarData } from '@/features/calendar/use-calendar-data';
import { useTheme } from '@/hooks/use-theme';
import { buildEventsForRange, type CalendarEvent } from '@/services/calendar.service';
import { rescheduleSession } from '@/services/sessions.service';
import { setTaskDone, updateTask } from '@/services/tasks.service';
import type { ISODate } from '@/types';
import { addDays, formatExamDate, formatFullDate, fromISODate, toISODate } from '@/utils/date';

/** How far ahead the agenda runs. Beyond six weeks a plan is a guess, not a schedule. */
const HORIZON_DAYS = 42;
/** How many days the strip offers to jump to. Two weeks is as far as anyone scrubs by hand. */
const STRIP_DAYS = 14;

/**
 * Everything coming up, as one continuous list.
 *
 * Calendario's own screen shows the route and one day at a time — whichever
 * day you picked off the chart. This is the other half: no chart, no grid,
 * just a row of days to jump to and then the days themselves running on one
 * after another. Reached by tapping the route card.
 */
export default function AgendaScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const data = useCalendarData();
  const [refreshing, setRefreshing] = useState(false);
  const [undoAction, setUndoAction] = useState<{ label: string; run: () => Promise<void> } | null>(null);
  // Separate from the action so the toast keeps its words while it slides away.
  const [undoOpen, setUndoOpen] = useState(false);
  // One shared timer: a second action must replace the first banner's countdown, not race it,
  // and leaving the screen must not leave a timer behind.
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearUndoTimer = () => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = null;
  };
  const showUndo = (label: string, revert: () => Promise<void>) => {
    clearUndoTimer();
    undoTimer.current = setTimeout(() => setUndoOpen(false), 4000);
    setUndoOpen(true);
    setUndoAction({
      label,
      run: async () => {
        clearUndoTimer();
        setUndoOpen(false);
        await revert();
        await data.reload();
      },
    });
  };
  useEffect(
    () => () => {
      if (undoTimer.current) clearTimeout(undoTimer.current);
    },
    [],
  );

  const today = toISODate(new Date());
  /** Where the list starts — moved by the strip or by the date sheet. */
  const [startDate, setStartDate] = useState<ISODate>(today);
  /**
   * Where the strip's fortnight begins. Separate from `startDate` on purpose:
   * if the strip re-anchored on every card you tapped, all fourteen dates
   * would change under your finger and the day you chose would always be the
   * first one. Only a jump from the date sheet moves the window.
   */
  const [stripAnchor, setStripAnchor] = useState<ISODate>(today);
  const [pickerOpen, setPickerOpen] = useState(false);

  /** Jumping: the list and the strip's window move together. */
  const jumpTo = (date: ISODate) => {
    setStartDate(date);
    setStripAnchor(date);
  };

  /**
   * The events fetched. Wider than the list on screen: the date sheet shows a
   * whole month at a time with its study load and exams, and that month can
   * sit either side of where the list currently starts.
   */
  const earliest = [startDate, stripAnchor, today].sort()[0];
  const latest = [startDate, stripAnchor, today].sort()[2];
  const windowStart = earliest;
  const windowEnd = toISODate(addDays(fromISODate(latest) ?? new Date(), HORIZON_DAYS));

  const events = useMemo(
    () =>
      buildEventsForRange(
        windowStart,
        windowEnd,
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
      today,
      windowStart,
      windowEnd,
      data.exams,
      data.deadlines,
      data.lessons,
      data.tasks,
      data.courses,
      data.topics,
      data.sessions,
      data.preferences,
    ],
  );

  const eventsByDate = useMemo(() => {
    const map: Record<ISODate, CalendarEvent[]> = {};
    for (const event of events) {
      (map[event.date] ??= []).push(event);
    }
    return map;
  }, [events]);

  // The strip runs from the day the list starts on, not from today: once you
  // have jumped to March the fortnight that matters is March's.
  /** The two things the date sheet colours its month with. */
  const studyMinutesByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const event of events) {
      if (event.kind !== 'sessione') continue;
      map[event.date] = (map[event.date] ?? 0) + (event.durationMinutes ?? 0);
    }
    return map;
  }, [events]);

  const examDates = useMemo(
    () => new Set(events.filter((event) => event.kind === 'esame').map((event) => event.date)),
    [events],
  );

  const stripDays = useMemo<DayStripEntry[]>(() => {
    const out: DayStripEntry[] = [];
    for (let offset = 0; offset < STRIP_DAYS; offset += 1) {
      const date = toISODate(addDays(fromISODate(stripAnchor) ?? new Date(), offset));
      const dayEvents = eventsByDate[date] ?? [];
      out.push({
        date,
        studyMinutes: dayEvents
          .filter((event) => event.kind === 'sessione')
          .reduce((sum, event) => sum + (event.durationMinutes ?? 0), 0),
        isExam: dayEvents.some((event) => event.kind === 'esame'),
      });
    }
    return out;
  }, [eventsByDate, stripAnchor]);

  const days = useMemo<AgendaDay[]>(() => {
    const out: AgendaDay[] = [];
    let cursor = startDate;
    while (cursor <= windowEnd) {
      const dayEvents = eventsByDate[cursor] ?? [];
      // The day the list starts on always appears, even empty: a day you
      // deliberately tapped in the strip disappearing would read as a bug.
      if (cursor === startDate || dayEvents.length > 0) {
        out.push({
          date: cursor,
          events: dayEvents,
          studyMinutes: dayEvents
            .filter((event) => event.kind === 'sessione')
            .reduce((sum, event) => sum + (event.durationMinutes ?? 0), 0),
        });
      }
      cursor = toISODate(addDays(fromISODate(cursor) ?? new Date(), 1));
    }
    return out;
  }, [eventsByDate, startDate, windowEnd]);

  const onRefresh = async () => {
    setRefreshing(true);
    await data.reload();
    setRefreshing(false);
  };

  const tomorrowOf = (date: ISODate): ISODate => toISODate(addDays(fromISODate(date) ?? new Date(), 1));

  /** "Da oggi" while you are standing on today; the date itself once you aren't. */
  const startLabel = startDate === today ? 'Da oggi' : `Dal ${formatExamDate(startDate)}`;

  // The failure takes the whole screen (green scene, title kept), so it is
  // returned here and never rendered inside the scaffold's scroll, where its
  // flex:1 had no height to fill.
  if (data.error && !data.loading) {
    return <SceneState kind="error" onRetry={data.reload} title="Agenda" />;
  }

  const rowText = { ...theme.typeV2.bodyCompact, color: theme.colors.text } as const;

  return (
    <View style={{ flex: 1 }}>
      <ScreenScaffold
        title="Agenda"
        titleStyle={theme.typeV2.pageTitle}
        showsBackButton
        onRefresh={onRefresh}
        refreshing={refreshing}
        // The board spaces its own blocks (12 under the title, 14 around the
        // strip), so the scaffold's 24 pt gap is turned off.
        contentContainerStyle={{ gap: 0 }}>
        {/* The date control, on the line under the title; it replaces a
            subtitle. It stays outside the title block, which fades on
            scroll: a half-transparent button that still answers a tap is
            worse than one that has plainly gone. */}
        <FadeIn
          delay={40}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            marginTop: theme.spacing.md,
            marginBottom: theme.spacing.md,
          }}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`L'agenda parte dal ${formatFullDate(fromISODate(startDate) ?? new Date())}. Scegli un'altra data`}
            onPress={() => setPickerOpen(true)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.sm,
              height: 38,
              paddingHorizontal: theme.spacing.md,
              borderRadius: theme.radius.pill,
              backgroundColor: startDate === today ? theme.colors.card : theme.colors.accentMuted,
              borderWidth: theme.borderWidth.hairline,
              borderColor: startDate === today ? theme.colors.border : theme.colors.accent,
            }}>
            <Icon name="calendar" size={16} color={theme.colors.accent} />
            <Text style={{ ...rowText, fontFamily: theme.fontFamily.medium }}>{startLabel}</Text>
            {/* No chevron-down glyph: the right one, turned a quarter. */}
            <View style={{ transform: [{ rotate: '90deg' }] }}>
              <Icon name="chevron-right" size={14} color={theme.colors.textMuted} />
            </View>
          </PressableScale>

          {startDate === today ? (
            <Text style={{ ...theme.typeV2.meta, color: theme.colors.textSubtle }}>6 settimane</Text>
          ) : (
            // From March there is no stepping back to today one arrow at a
            // time, so the way back is a button.
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Torna a oggi"
              onPress={() => jumpTo(today)}
              hitSlop={8}
              style={({ pressed }) => ({
                paddingVertical: theme.spacing.sm,
                paddingHorizontal: theme.spacing.xs,
                opacity: pressed ? 0.5 : 1,
              })}>
              <Text style={{ ...rowText, fontFamily: theme.fontFamily.semibold, color: theme.colors.accent }}>
                Oggi
              </Text>
            </Pressable>
          )}
        </FadeIn>

        {/* Beside the control, not inside it: entrances never nest (board: 80 ms). */}
        <FadeIn delay={80} style={{ marginHorizontal: -theme.spacing.xl, paddingTop: 2 }}>
          <DayStrip days={stripDays} today={today} selectedDate={startDate} onSelectDate={setStartDate} />
        </FadeIn>

        {data.loading ? (
          <View style={{ marginTop: 20 }}>
            <AgendaSkeleton />
          </View>
        ) : (
          // Keyed on the day the list starts from: picking another day in the
          // strip remounts it and replays the staggered entrance. It is not
          // wrapped in a FadeIn: every head and row rises on its own.
          <View style={{ marginTop: 20 }}>
            <AgendaTimeline
              key={startDate}
              staggered
              groupSessions
              days={days}
              today={today}
              tomorrow={tomorrowOf(today)}
              onOpen={(event) => {
                if (event.kind === 'sessione') {
                  router.push({
                    pathname: '/session/[sessionId]',
                    params: { sessionId: event.refId },
                  });
                } else if (event.kind === 'esame') {
                  router.push({
                    pathname: '/exam/[examId]',
                    params: { examId: event.refId },
                  });
                }
              }}
              onCompleteTask={async (event) => {
                await setTaskDone(event.refId, true);
                await data.reload();
                showUndo('Promemoria completato', () => setTaskDone(event.refId, false));
              }}
              onPostponeTask={async (event) => {
                const originalDate = event.date;
                await updateTask(event.refId, { title: event.title, date: tomorrowOf(event.date) });
                await data.reload();
                showUndo('Rimandato a domani', () =>
                  updateTask(event.refId, { title: event.title, date: originalDate }),
                );
              }}
              onMoveSession={async (event) => {
                const originalDate = event.date;
                await rescheduleSession(event.refId, tomorrowOf(event.date));
                await data.reload();
                showUndo('Sessione spostata a domani', () => rescheduleSession(event.refId, originalDate));
              }}
            />
          </View>
        )}

        <StartDateSheet
          visible={pickerOpen}
          onClose={() => setPickerOpen(false)}
          value={startDate}
          onSelect={jumpTo}
          today={today}
          eventsByDate={eventsByDate}
          studyMinutesByDate={studyMinutesByDate}
          dailyMinutes={data.preferences.dailyMinutes}
          examDates={examDates}
        />
      </ScreenScaffold>

      {/* At screen level, not inside the scroll: absolute there it would sit at
          the bottom of the content and scroll away with it. */}
      <UndoToast
        label={undoAction?.label ?? ''}
        visible={undoOpen}
        onUndo={() => void undoAction?.run()}
        bottom={Math.max(28, insets.bottom)}
      />
    </View>
  );
}
