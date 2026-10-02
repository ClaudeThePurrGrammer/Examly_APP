import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import type { ISODate } from '@/types';
import { WEEKDAY_LABELS, formatDuration, formatExamDate, weekdayOf } from '@/utils/date';

export type RouteDay = {
  date: ISODate;
  /** Minutes of study planned that day. */
  studyMinutes: number;
  /** The name of the exam falling on this day, if one does. */
  examName: string | null;
};

export type RouteChartProps = {
  days: RouteDay[];
  today: ISODate;
  selectedDate: ISODate;
  /** A day's budget, in minutes: the height a bar reaches when the day is full. */
  dailyMinutes: number;
  onSelectDate: (date: ISODate) => void;
  /** Opens the full agenda. The card itself carries this; the bars do not. */
  onOpenAgenda: () => void;
};

/** Tall enough to tell 30 minutes from three hours, short enough to leave the page to the agenda. */
const CHART_HEIGHT = 76;
/** A bar plus its gap. Fixed rather than shared out, so the chart scrolls instead of thinning to threads. */
const SLOT_WIDTH = 22;
const BAR_WIDTH = 14;
/** A day with nothing planned still gets a mark — otherwise it reads as missing data. */
const EMPTY_BAR_HEIGHT = 4;
/** The same curve the tab bar's pill travels on: leaves fast, settles slowly, never bounces. */
const SELECTION_EASING = Easing.bezier(0.22, 1, 0.36, 1);
const SELECTION_DURATION = 320;

/**
 * The route: one bar per day from today onwards, as tall as the study planned
 * on it, with each exam a full-height bar of its own.
 *
 * This is the calendar's answer to the questions a month grid never answered —
 * how long until the exam, where the free days are, which week is a wall. A
 * grid spends half the screen listing dates you already know and makes you tap
 * them one at a time to find out anything; here the shape of the next month is
 * the picture.
 *
 * Two different taps, deliberately: a bar selects that day, and the panel under
 * the chart changes to show it. Anywhere else on the card opens the agenda,
 * where the days run on continuously. The bars are their own `Pressable`s, so a
 * tap on one never reaches the card behind it.
 *
 * It scrolls horizontally rather than fitting the whole run on screen. Squeezed
 * to fit, a month of bars is 4pt wide: unreadable, and far too thin to hit.
 */
export function RouteChart({
  days,
  today,
  selectedDate,
  dailyMinutes,
  onSelectDate,
  onOpenAgenda,
}: RouteChartProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();

  // The scale is the busiest day of the run, or the daily budget when every
  // day sits under it. Scaling to the budget alone flattens the chart the
  // moment one day goes over, and scaling to the busiest day alone would make
  // a week of twenty-minute sessions look like a week of hard work.
  const busiest = days.reduce((most, day) => Math.max(most, day.studyMinutes), 0);
  const scale = Math.max(busiest, dailyMinutes > 0 ? dailyMinutes : 120);
  const nextExam = days.find((day) => day.examName !== null);
  const minutesBeforeExam = nextExam
    ? days.filter((day) => day.date < nextExam.date).reduce((sum, day) => sum + day.studyMinutes, 0)
    : days.reduce((sum, day) => sum + day.studyMinutes, 0);
  const freeDays = (nextExam ? days.filter((day) => day.date < nextExam.date) : days).filter(
    (day) => day.studyMinutes === 0 && day.examName === null,
  ).length;

  // The marker under the bars is one view that travels, not a mark that
  // appears on each slot in turn: a selection that jumps between two places
  // reads as two separate things blinking, one that slides reads as the same
  // thing moving — and it shows how far you went.
  const selectedIndex = Math.max(
    days.findIndex((day) => day.date === selectedDate),
    0,
  );
  const markerX = useSharedValue(selectedIndex * SLOT_WIDTH);

  useEffect(() => {
    const target = selectedIndex * SLOT_WIDTH;
    markerX.value = reducedMotion
      ? target
      : withTiming(target, { duration: SELECTION_DURATION, easing: SELECTION_EASING });
  }, [markerX, reducedMotion, selectedIndex]);

  const markerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: markerX.value }],
  }));

  return (
    <Card onPress={onOpenAgenda} elevation="md" style={{ gap: theme.spacing.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
        <Text variant="heading" style={{ flex: 1 }}>
          La tua rotta
        </Text>
        {/* The whole card opens the agenda; this is the same action with a
            name on it, so a screen reader has something to announce and
            something to land on. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Apri l’agenda completa"
          onPress={onOpenAgenda}
          hitSlop={10}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Text variant="caption" tone="accent">
            Agenda
          </Text>
          <Icon name="chevron-right" size={14} color={theme.colors.accent} />
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        // The bars are the scroll surface and also the buttons: without this a
        // tap that moves by a pixel is swallowed as the start of a drag.
        keyboardShouldPersistTaps="handled"
        // A column inside a horizontal scroller: the slots in a row, the
        // travelling marker on its own line beneath them. The column is as
        // wide as the row, so it still scrolls sideways.
        contentContainerStyle={{ flexDirection: 'column', paddingRight: theme.spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          {days.map((day) => {
            const isExam = day.examName !== null;
            const isToday = day.date === today;
            const isSelected = day.date === selectedDate;
            const ratio = Math.min(day.studyMinutes / scale, 1);
            const height = isExam
              ? CHART_HEIGHT
              : day.studyMinutes > 0
                ? Math.round(EMPTY_BAR_HEIGHT + 12 + ratio * (CHART_HEIGHT - 16))
                : EMPTY_BAR_HEIGHT;

            return (
              <Pressable
                key={day.date}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${formatExamDate(day.date)}${isToday ? ', oggi' : ''}${
                  isExam ? `, esame di ${day.examName}` : ''
                }${
                  day.studyMinutes > 0
                    ? `, ${formatDuration(day.studyMinutes)} di studio`
                    : isExam
                      ? ''
                      : ', niente in programma'
                }`}
                onPress={() => onSelectDate(day.date)}
                hitSlop={{ top: 8, bottom: 8 }}
                style={({ pressed }) => ({
                  width: SLOT_WIDTH,
                  alignItems: 'center',
                  gap: theme.spacing.xs,
                  opacity: pressed ? 0.55 : 1,
                })}>
                {/* A fixed box so every bar hangs from the same baseline and
                    the whole slot, not just the coloured part, takes the tap. */}
                <View style={{ height: CHART_HEIGHT, justifyContent: 'flex-end' }}>
                  <View
                    style={{
                      width: BAR_WIDTH,
                      height,
                      borderRadius: BAR_WIDTH / 2,
                      overflow: 'hidden',
                      backgroundColor: day.studyMinutes > 0 || isExam ? 'transparent' : theme.colors.border,
                    }}>
                    {day.studyMinutes > 0 || isExam ? (
                      // A layer at reduced opacity rather than a lighter hex:
                      // the accent stays the palette's own in both themes, with
                      // no colour arithmetic that could drift from the tokens.
                      <View
                        style={[
                          StyleSheet.absoluteFill,
                          { backgroundColor: theme.colors.accent, opacity: isExam ? 1 : 0.45 },
                        ]}
                      />
                    ) : null}
                  </View>
                </View>

                <Text
                  variant="caption"
                  style={{
                    fontSize: 10,
                    color: isSelected || isToday ? theme.colors.accent : theme.colors.textSubtle,
                    ...(isSelected || isToday ? { fontFamily: theme.fontFamily.semibold } : null),
                  }}>
                  {WEEKDAY_LABELS[weekdayOf(day.date)].charAt(0)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* The travelling marker, laid under the row of slots. A view of its
            own rather than a mark on each bar: an exam's bar is already solid
            accent, so a ring drawn on it was invisible — the one state that
            most needs to be seen. */}
        <Animated.View
          pointerEvents="none"
          style={[
            {
              width: BAR_WIDTH,
              height: 3,
              borderRadius: 2,
              marginLeft: (SLOT_WIDTH - BAR_WIDTH) / 2,
              marginTop: 2,
              backgroundColor: theme.colors.accent,
            },
            markerStyle,
          ]}
        />
      </ScrollView>

      <View
        style={{
          borderTopWidth: theme.borderWidth.hairline,
          borderTopColor: theme.colors.border,
          paddingTop: theme.spacing.md,
        }}>
        <Text variant="caption" tone="muted">
          {nextExam
            ? `${formatDuration(minutesBeforeExam)} pianificate prima di ${nextExam.examName}.`
            : `${formatDuration(minutesBeforeExam)} pianificate nelle prossime settimane.`}
          {freeDays > 0 ? ` ${freeDays} ${freeDays === 1 ? 'giorno libero' : 'giorni liberi'}.` : ''}
        </Text>
      </View>
    </Card>
  );
}
