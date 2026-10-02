import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Chip } from '@/components/ui/chip';
import { FadeIn } from '@/components/ui/fade-in';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { MonthGrid } from '@/features/calendar/month-grid';
import { useTheme } from '@/hooks/use-theme';
import type { CalendarEvent } from '@/services/calendar.service';
import type { ISODate } from '@/types';
import { addDays, formatMonthYear, fromISODate, toISODate } from '@/utils/date';

/** Short month names for the year panel — the full ones don't fit three to a row. */
const MONTH_SHORT = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];

/**
 * How far the year stepper will go. A degree is a few years long and the
 * semester behind you is worth rereading, so: two back, five forward. Without
 * a bound the stepper is an infinite corridor with nothing in it.
 */
const YEARS_BACK = 2;
const YEARS_FORWARD = 5;

export type StartDateSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** The day the agenda currently starts from. */
  value: ISODate;
  onSelect: (date: ISODate) => void;
  today: ISODate;
  eventsByDate: Record<ISODate, CalendarEvent[]>;
  studyMinutesByDate: Record<ISODate, number>;
  dailyMinutes: number;
  examDates: Set<ISODate>;
};

/** The Monday after a given day — never today, even when today is a Monday. */
function nextMonday(from: ISODate): ISODate {
  const date = fromISODate(from) ?? new Date();
  const weekday = date.getDay();
  const ahead = (8 - weekday) % 7 || 7;
  return toISODate(addDays(date, ahead));
}

/**
 * Picks the day the Agenda starts from.
 *
 * It is the month grid from the Calendario tab, which this replaces: the same
 * component, the same green for how much study a day holds, the same bold
 * accent on exam days. Choosing a date on a neutral calendar means choosing
 * blind; here the month you are picking from already shows where the exams
 * fall and which weeks are walls.
 *
 * The month's own title is a button into a second panel, where the year steps
 * separately from the month. With month arrows alone, October 2026 to March
 * 2027 is five taps; here it is two.
 */
export function StartDateSheet({
  visible,
  onClose,
  value,
  onSelect,
  today,
  eventsByDate,
  studyMinutesByDate,
  dailyMinutes,
  examDates,
}: StartDateSheetProps) {
  const theme = useTheme();
  const [visibleMonth, setVisibleMonth] = useState<Date>(() => fromISODate(value) ?? new Date());
  const [pickingMonth, setPickingMonth] = useState(false);

  const todayDate = fromISODate(today) ?? new Date();
  const minYear = todayDate.getFullYear() - YEARS_BACK;
  const maxYear = todayDate.getFullYear() + YEARS_FORWARD;
  const year = visibleMonth.getFullYear();

  const choose = (date: ISODate) => {
    onSelect(date);
    onClose();
  };

  const shiftMonth = (delta: number) => {
    setVisibleMonth(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + delta, 1));
  };

  const shiftYear = (delta: number) => {
    const next = year + delta;
    if (next < minYear || next > maxYear) return;
    setVisibleMonth(new Date(next, visibleMonth.getMonth(), 1));
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Da quando parte l'agenda">
      <View style={{ gap: theme.spacing.lg }}>
        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          <Chip label="Oggi" selected={value === today} onPress={() => choose(today)} />
          <Chip
            label="Lunedì prossimo"
            selected={value === nextMonday(today)}
            onPress={() => choose(nextMonday(today))}
          />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: pickingMonth }}
            accessibilityLabel={`${formatMonthYear(visibleMonth)}. Scegli mese e anno`}
            onPress={() => setPickingMonth((open) => !open)}
            hitSlop={8}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.xs,
              paddingVertical: theme.spacing.xs,
              paddingHorizontal: theme.spacing.sm,
              marginLeft: -theme.spacing.sm,
              borderRadius: theme.radius.pill,
              backgroundColor: pickingMonth ? theme.colors.accentMuted : 'transparent',
            }}>
            <Text
              variant="body"
              style={{
                ...theme.typeScale.title3,
                color: pickingMonth ? theme.colors.accent : theme.colors.text,
              }}>
              {formatMonthYear(visibleMonth)}
            </Text>
            {/* The icon set has no up/down chevron: this is the right-facing
                one turned, so the arrow points down to open and up to close. */}
            <View style={{ transform: [{ rotate: pickingMonth ? '-90deg' : '90deg' }] }}>
              <Icon
                name="chevron-right"
                size={16}
                color={pickingMonth ? theme.colors.accent : theme.colors.textMuted}
              />
            </View>
          </Pressable>

          <View style={{ flex: 1 }} />

          {/* The month arrows belong to the day grid; in the month-and-year
              panel there is no month on screen for them to step. */}
          {pickingMonth ? null : (
            <>
              <StepButton icon="chevron-left" label="Mese precedente" onPress={() => shiftMonth(-1)} />
              <StepButton icon="chevron-right" label="Mese successivo" onPress={() => shiftMonth(1)} />
            </>
          )}
        </View>

        {/* Keyed on what is actually on screen — the panel, and which month
            the day grid is showing — so stepping a month or opening the year
            picker fades the new content in instead of replacing it between
            two frames. */}
        {pickingMonth ? (
          <FadeIn key={`mesi-${year}`} style={{ gap: theme.spacing.md }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: theme.colors.muted,
                borderRadius: theme.radius.pill,
                padding: 4,
              }}>
              <StepButton
                icon="chevron-left"
                label="Anno precedente"
                disabled={year <= minYear}
                onPress={() => shiftYear(-1)}
              />
              <Text variant="heading" style={{ flex: 1, textAlign: 'center' }}>
                {year}
              </Text>
              <StepButton
                icon="chevron-right"
                label="Anno successivo"
                disabled={year >= maxYear}
                onPress={() => shiftYear(1)}
              />
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
              {MONTH_SHORT.map((name, index) => {
                const selected = index === visibleMonth.getMonth();

                return (
                  <Pressable
                    key={name}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${name} ${year}`}
                    onPress={() => {
                      setVisibleMonth(new Date(year, index, 1));
                      setPickingMonth(false);
                    }}
                    style={{
                      // Three to a row, whatever the sheet's width.
                      width: '31%',
                      flexGrow: 1,
                      height: 46,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: theme.radius.base,
                      backgroundColor: selected ? theme.colors.accent : theme.colors.card,
                      borderWidth: theme.borderWidth.hairline,
                      borderColor: selected ? theme.colors.accent : theme.colors.border,
                    }}>
                    <Text
                      variant={selected ? 'bodyMedium' : 'body'}
                      style={{ color: selected ? theme.colors.onAccent : theme.colors.text }}>
                      {name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text variant="caption" tone="muted">
              Scelto il mese si torna ai giorni.
            </Text>
          </FadeIn>
        ) : (
          <FadeIn
            key={`giorni-${visibleMonth.getFullYear()}-${visibleMonth.getMonth()}`}
            style={{ gap: theme.spacing.md }}>
            <MonthGrid
              flat
              monthDate={visibleMonth}
              selectedDate={value}
              today={today}
              eventsByDate={eventsByDate}
              onSelectDate={choose}
              studyMinutesByDate={studyMinutesByDate}
              dailyMinutes={dailyMinutes}
              examDates={examDates}
            />
            <Text variant="caption" tone="muted">
              Il verde dice quanto studio hai in programma quel giorno. In grassetto gli esami.
            </Text>
          </FadeIn>
        )}
      </View>
    </BottomSheet>
  );
}

/** A quiet 34pt glyph for stepping months and years — not the accent circle, which is for a screen's actions. */
function StepButton({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: 'chevron-left' | 'chevron-right';
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      android_ripple={{ color: theme.colors.accentMuted, radius: 18 }}
      style={({ pressed }) => ({
        width: 38,
        height: 38,
        borderRadius: theme.radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.3 : pressed ? 0.5 : 1,
      })}>
      <Icon name={icon} size={18} color={theme.colors.textMuted} />
    </Pressable>
  );
}
