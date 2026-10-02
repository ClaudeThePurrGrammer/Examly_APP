import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import type { Theme } from '@/constants/theme';
import type { ISODate } from '@/types';
import { WEEKDAY_LABELS, formatDuration, formatExamDate, weekdayOf } from '@/utils/date';

export type DayStripEntry = {
  date: ISODate;
  studyMinutes: number;
  isExam: boolean;
};

export type DayStripProps = {
  days: DayStripEntry[];
  today: ISODate;
  /** The day the agenda currently starts from. */
  selectedDate: ISODate;
  onSelectDate: (date: ISODate) => void;
};

const CARD_WIDTH = 46;
/** Short enough that the next day is already readable while the old one lets go. */
const SELECTION_DURATION = 220;

/**
 * The row of days above the agenda. Tapping one makes the list start there,
 * which is the phone-sized version of jumping to a date: the days after it
 * still run on underneath, so you land on the day you asked for without
 * losing what follows it.
 *
 * Each card carries a small bar when something is planned that day — enough
 * to tell a full week from an empty one while scanning, without repeating the
 * route chart's job of saying how much.
 *
 * The selection cross-fades rather than jumping: the card you left and the
 * card you chose animate at the same time, through the same values, so the
 * green appears to move between them. Colours are interpolated rather than
 * swapped because the text has to travel with its background — flipped
 * outright, white lettering lands on a card that is still white for the
 * length of the fade.
 */
export function DayStrip({ days, today, selectedDate, onSelectDate }: DayStripProps) {
  const theme = useTheme();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      // The strip runs edge to edge: the caller cancels the page's side
      // padding with a negative margin, and it is put back here as scrollable
      // space, so the first and last card can scroll past the screen edge
      // instead of being clipped by it.
      contentContainerStyle={{
        gap: theme.spacing.sm,
        paddingHorizontal: theme.spacing.xl,
      }}>
      {days.map((day) => (
        <DayCard
          key={day.date}
          day={day}
          theme={theme}
          isToday={day.date === today}
          isSelected={day.date === selectedDate}
          onPress={() => onSelectDate(day.date)}
        />
      ))}
    </ScrollView>
  );
}

function DayCard({
  day,
  theme,
  isToday,
  isSelected,
  onPress,
}: {
  day: DayStripEntry;
  theme: Theme;
  isToday: boolean;
  isSelected: boolean;
  onPress: () => void;
}) {
  const reducedMotion = useReducedMotion();
  // 0 = resting, 1 = selected. Every colour on the card reads from this one
  // value, so nothing can get out of step with anything else.
  const progress = useSharedValue(isSelected ? 1 : 0);

  useEffect(() => {
    const target = isSelected ? 1 : 0;
    progress.value = reducedMotion ? target : withTiming(target, { duration: SELECTION_DURATION });
  }, [isSelected, progress, reducedMotion]);

  const restingNumberColor = day.isExam || isToday ? theme.colors.accent : theme.colors.text;

  const cardStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [theme.colors.card, theme.colors.accent]),
    borderColor: interpolateColor(
      progress.value,
      [0, 1],
      // Today keeps the accent edge when it isn't the one selected, so "where
      // I am" and "what I'm looking at" stay two readable states.
      [isToday ? theme.colors.accent : theme.colors.border, theme.colors.accent],
    ),
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={`${formatExamDate(day.date)}${isToday ? ', oggi' : ''}${
        day.isExam ? ', esame' : ''
      }${day.studyMinutes > 0 ? `, ${formatDuration(day.studyMinutes)} di studio` : ''}`}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
      <Animated.View
        style={[
          {
            width: CARD_WIDTH,
            borderRadius: theme.radius.base,
            paddingVertical: theme.spacing.sm,
            alignItems: 'center',
            gap: 2,
            borderWidth: theme.borderWidth.hairline,
          },
          cardStyle,
        ]}>
        <AnimatedLabel
          progress={progress}
          from={theme.colors.textSubtle}
          to={theme.colors.onAccent}
          style={{ ...theme.typography.caption, fontSize: 10 }}>
          {WEEKDAY_LABELS[weekdayOf(day.date)].toUpperCase()}
        </AnimatedLabel>

        <AnimatedLabel
          progress={progress}
          from={restingNumberColor}
          to={theme.colors.onAccent}
          style={theme.typography.heading}>
          {String(Number(day.date.slice(8, 10)))}
        </AnimatedLabel>

        <View style={{ width: 18, height: 3, borderRadius: 2, overflow: 'hidden' }}>
          {day.studyMinutes > 0 ? (
            <AnimatedBar progress={progress} from={theme.colors.accent} to={theme.colors.onAccent} />
          ) : null}
        </View>
      </Animated.View>
    </Pressable>
  );
}

/**
 * A line of text whose colour travels with the card behind it. Not the app's
 * `Text`: an animated colour has to be driven on the UI thread, which means
 * `Animated.Text` — the type scale is applied by hand so it still comes from
 * the same tokens.
 */
function AnimatedLabel({
  progress,
  from,
  to,
  style,
  children,
}: {
  progress: SharedValue<number>;
  from: string;
  to: string;
  style: Record<string, unknown>;
  children: string;
}) {
  const animated = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, [0, 1], [from, to]),
  }));

  return <Animated.Text style={[style, animated]}>{children}</Animated.Text>;
}

/** The "something planned today" bar, which flips to the on-accent tone with its card. */
function AnimatedBar({ progress, from, to }: { progress: SharedValue<number>; from: string; to: string }) {
  const animated = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [from, to]),
  }));

  return <Animated.View style={[StyleSheet.absoluteFill, animated]} />;
}
