import { View } from 'react-native';

import { PressableScale } from '@/components/ui/pressable-scale';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import type { ISODate } from '@/types';
import { formatExamDate, fromISODate } from '@/utils/date';

export type ExamDateRowProps = {
  name: string;
  date: ISODate;
  daysLeft: number;
  /** CFU; the second line is left out when the exam has none (decision 10). */
  credits?: number;
  /** Behind pace (`exam-pace.ts`): the date box turns warm. Never per course (decision 3). */
  behind: boolean;
  onPress: () => void;
};

/** "tra 12 gg", with the two days that read better as words. */
function shortCountdown(daysLeft: number): string {
  if (daysLeft <= 0) return 'oggi';
  if (daysLeft === 1) return 'domani';
  return `tra ${daysLeft} gg`;
}

/**
 * An exam as a row led by its 46×46 date box ("15 / OTT"). Used by Home's
 * "Prossimi esami"; built to be shared with Esami and Calendario.
 */
export function ExamDateRow({ name, date, daysLeft, credits, behind, onPress }: ExamDateRowProps) {
  const theme = useTheme();
  const countdown = shortCountdown(daysLeft);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${formatExamDate(date)}, ${countdown}${behind ? ', in ritardo' : ''}`}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
      <ExamDateBox date={date} behind={behind} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={theme.typeV2.rowTitle}>
          {name}
        </Text>
        {credits ? (
          <Text style={{ ...theme.typeV2.meta, color: theme.colors.textSubtle }}>{credits} CFU</Text>
        ) : null}
      </View>
      <Text style={{ ...theme.typeV2.eyebrow, color: theme.colors.textMuted }}>{countdown}</Text>
    </PressableScale>
  );
}

/** The 46×46 "15 / OTT" box. Green, or warm when the exam is behind pace — never per course. */
export function ExamDateBox({ date, behind }: { date: ISODate; behind: boolean }) {
  const theme = useTheme();
  const parsed = fromISODate(date);
  const ink = behind ? theme.colors.warm : theme.colors.accent;

  return (
    <View
      style={{
        width: 46,
        height: 46,
        borderRadius: theme.radius.dateBox,
        backgroundColor: behind ? theme.colors.warmMuted : theme.colors.accentMuted,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Text style={{ ...theme.typeV2.dateDay, color: ink, fontVariant: ['tabular-nums'] }}>
        {parsed ? parsed.getDate() : '–'}
      </Text>
      <Text style={{ ...theme.typeV2.dateMonth, color: ink }}>
        {parsed ? formatExamDate(date).split(' ')[1].slice(0, 3).toUpperCase() : ''}
      </Text>
    </View>
  );
}
