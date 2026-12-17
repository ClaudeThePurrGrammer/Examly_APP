import { useEffect } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { HeroCard } from '@/components/ui/hero';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import {
  CHART_HEIGHT,
  barHeight,
  dayOfMonth,
  isMonthStart,
  nextExamLine,
  numberLabel,
  routeScale,
  summarizeRoute,
  summaryLine,
  weekdayInitial,
  type RouteDay,
} from '@/features/calendar/route-chart-model';
import { useTheme } from '@/hooks/use-theme';
import type { ISODate } from '@/types';
import { formatDuration, formatExamDate } from '@/utils/date';

export type { RouteDay } from '@/features/calendar/route-chart-model';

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

/** A bar plus its gap. Fixed rather than shared out, so the chart scrolls instead of thinning to threads. */
const SLOT_WIDTH = 22;
const BAR_WIDTH = 14;
/** The board's card padding; the scroller cancels it so the bars run to the card's edge. */
const CARD_PADDING = 16;
/** Room after the last bar, so it never sits flush against the edge. */
const END_PADDING = 36;
const BAR_ENTRANCE_MS = 480;
/** Bars rise in a stagger, but only the first dozen: a month of them would take two seconds. */
const BAR_STAGGER_MS = 30;
const BAR_STAGGER_MAX = 12;
const SELECTION_FADE_MS = 200;
const MARKER_MS = 280;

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

  const scale = routeScale(days, dailyMinutes);
  const summary = summarizeRoute(days);
  const subtitle = nextExamLine(summary);

  // The marker under the bars is one view that travels, not a mark that
  // appears on each slot in turn: a selection that jumps between two places
  // reads as two separate things blinking, one that slides reads as the same
  // thing moving — and it shows how far you went. Derived from the selection
  // rather than driven from an effect, so there is nothing to start by hand.
  const selectedIndex = Math.max(
    days.findIndex((day) => day.date === selectedDate),
    0,
  );
  const markerTarget = selectedIndex * SLOT_WIDTH;
  const markerX = useDerivedValue(() =>
    reducedMotion
      ? markerTarget
      : withTiming(markerTarget, { duration: MARKER_MS, easing: theme.motion.easing.out }),
  );
  const markerStyle = useAnimatedStyle(() => ({ transform: [{ translateX: markerX.value }] }));

  return (
    // The whole card opens the agenda; the "Agenda" link inside is the same
    // action with a name on it, so a screen reader has something to announce.
    <PressableScale onPress={onOpenAgenda} accessibilityRole="button" accessibilityLabel="Apri l'agenda">
      <HeroCard>
        <View
          style={{
            paddingTop: CARD_PADDING,
            paddingHorizontal: CARD_PADDING,
            paddingBottom: 14,
            gap: theme.spacing.md,
          }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 1 }}>
              <Text style={{ ...theme.typeV2.cardHeading, color: theme.hero.on }}>La tua rotta</Text>
              {subtitle ? (
                <Text style={{ ...theme.typeV2.footnote, color: theme.hero.onMuted }}>{subtitle}</Text>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Apri l'agenda completa"
              onPress={onOpenAgenda}
              hitSlop={10}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 2,
                paddingTop: theme.spacing.xs,
                paddingBottom: theme.spacing.xs,
                paddingLeft: theme.spacing.sm,
              }}>
              <Text style={{ ...theme.typeV2.eyebrow, color: theme.hero.on }}>Agenda</Text>
              <Icon name="chevron-right" size={14} strokeWidth={2} color={theme.hero.on} />
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            // The bars are the scroll surface and also the buttons: without this a
            // tap that moves by a pixel is swallowed as the start of a drag.
            keyboardShouldPersistTaps="handled"
            style={{ marginHorizontal: -CARD_PADDING }}
            // A column inside a horizontal scroller: the slots in a row, the
            // travelling marker on its own line beneath them. The column is as
            // wide as the row, so it still scrolls sideways.
            contentContainerStyle={{
              flexDirection: 'column',
              paddingLeft: CARD_PADDING,
              paddingRight: CARD_PADDING + END_PADDING,
            }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
              {days.map((day, index) => (
                <RouteSlot
                  key={day.date}
                  day={day}
                  index={index}
                  scale={scale}
                  isToday={day.date === today}
                  isSelected={day.date === selectedDate}
                  onSelect={onSelectDate}
                />
              ))}
            </View>

            <Animated.View
              pointerEvents="none"
              style={[
                {
                  width: BAR_WIDTH,
                  height: 3,
                  borderRadius: 2,
                  marginLeft: (SLOT_WIDTH - BAR_WIDTH) / 2,
                  marginTop: 3,
                  backgroundColor: theme.hero.on,
                },
                markerStyle,
              ]}
            />
          </ScrollView>

          <View
            style={{
              borderTopWidth: theme.borderWidth.hairline,
              borderTopColor: theme.hero.divider,
              paddingTop: 11,
            }}>
            <Text style={{ ...theme.typeV2.footnote, color: theme.hero.onMuted }}>
              {summaryLine(summary)}
            </Text>
          </View>
        </View>
      </HeroCard>
    </PressableScale>
  );
}

function RouteSlot({
  day,
  index,
  scale,
  isToday,
  isSelected,
  onSelect,
}: {
  day: RouteDay;
  index: number;
  scale: number;
  isToday: boolean;
  isSelected: boolean;
  onSelect: (date: ISODate) => void;
}) {
  const theme = useTheme();
  const isExam = day.examName !== null;
  const hot = isSelected || isToday;
  const monthStart = isMonthStart(day.date);
  const number = numberLabel(day.date, hot);
  // 0.75 white on the board; `onMuted` (0.86) is the project's measured
  // replacement for secondary text on this green.
  const idle = theme.hero.onMuted;

  return (
    <PressableScale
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
      onPress={() => onSelect(day.date)}
      hitSlop={{ top: 8, bottom: 8 }}
      style={{
        width: SLOT_WIDTH,
        alignItems: 'center',
        // A month's first day is set apart by a hairline on its left.
        borderLeftWidth: monthStart ? 1 : 0,
        borderLeftColor: theme.hero.trackStrong,
      }}>
      {/* The flag: the exam's day number, above its full-height bar. */}
      <Text
        style={{
          ...theme.typeV2.micro,
          height: 14,
          color: theme.hero.on,
          fontVariant: ['tabular-nums'],
        }}>
        {isExam ? String(dayOfMonth(day.date)) : ''}
      </Text>

      {/* A fixed box so every bar hangs from the same baseline and the whole
          slot, not just the coloured part, takes the tap. */}
      <View style={{ height: CHART_HEIGHT, justifyContent: 'flex-end' }}>
        <RouteBar
          height={barHeight(day, scale)}
          isExam={isExam}
          isEmpty={!isExam && day.studyMinutes <= 0}
          isSelected={isSelected}
          delay={Math.min(index, BAR_STAGGER_MAX) * BAR_STAGGER_MS}
        />
      </View>

      <Text
        style={{
          ...theme.typeV2.micro,
          lineHeight: 12,
          height: 12,
          marginTop: 5,
          color: hot ? theme.hero.on : idle,
          fontFamily: hot ? theme.fontFamily.bold : theme.fontFamily.regular,
        }}>
        {weekdayInitial(day.date)}
      </Text>
      <Text
        style={{
          ...theme.typeV2.microSmall,
          height: 11,
          color: hot ? theme.hero.on : idle,
          fontFamily: hot || monthStart ? theme.fontFamily.bold : theme.fontFamily.medium,
          fontVariant: ['tabular-nums'],
          letterSpacing: monthStart ? -0.18 : 0,
        }}>
        {number}
      </Text>
    </PressableScale>
  );
}

/**
 * One bar. Its rise (scaleY from the baseline, 0.15 → 1, with a stagger) runs
 * once, on mount of this component; the selection colour is derived from the
 * `isSelected` prop, so changing day only fades two bars and never re-runs the
 * rise. Reduced motion draws the bar in place and swaps colour at once.
 */
function RouteBar({
  height,
  isExam,
  isEmpty,
  isSelected,
  delay,
}: {
  height: number;
  isExam: boolean;
  isEmpty: boolean;
  isSelected: boolean;
  delay: number;
}) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const rise = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) return;
    rise.value = withDelay(
      delay,
      withTiming(1, { duration: BAR_ENTRANCE_MS, easing: theme.motion.easing.out }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Exams are always white and free days always the faint stub; only a
  // planned day changes with the selection.
  const resting = isExam ? theme.hero.on : isEmpty ? theme.hero.divider : theme.hero.barOnHeroMuted;
  const selected = isExam ? theme.hero.on : isEmpty ? theme.hero.divider : theme.hero.barOnHeroSelected;
  const selection = useDerivedValue(() =>
    withTiming(isSelected ? 1 : 0, {
      duration: reducedMotion ? 0 : SELECTION_FADE_MS,
      easing: theme.motion.easing.press,
    }),
  );

  const style = useAnimatedStyle(() => ({
    opacity: rise.value,
    transform: [{ scaleY: 0.15 + 0.85 * rise.value }],
    backgroundColor: interpolateColor(selection.value, [0, 1], [resting, selected]),
  }));

  return (
    <Animated.View
      style={[
        { width: BAR_WIDTH, height, borderRadius: BAR_WIDTH / 2, transformOrigin: ['50%', '100%', 0] },
        style,
      ]}
    />
  );
}
