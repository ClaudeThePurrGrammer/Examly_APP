import { memo } from 'react';
import { View } from 'react-native';

import { ExamDateBox } from '@/features/exams/exam-date-row';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { examWhenLine } from '@/features/exams/exam-when-line';
import type { ISODate } from '@/types';

export type ExamListRowProps = {
  name: string;
  date: ISODate;
  daysLeft: number;
  /** 0–1. */
  completion: number;
  /** "4 argomenti da consolidare in 3 settimane"; omitted for exams already past. */
  paceLine?: string;
  /** Behind pace (`exam-pace.ts`): warm date box and pace line. Never per days left. */
  behind?: boolean;
  /** No programme and no material yet: the pace line would be about stand-in topics, so it asks for the programme. */
  missing?: boolean;
  showDivider: boolean;
  /** Delay of the bar's fill, ms: the board staggers rows 60 ms apart after the 420 ms entrance. */
  barDelay?: number;
  onPress: () => void;
  /** Long press and the "⋯" button open the same menu; omitted rows have no button. */
  onMore: () => void;
};

/**
 * One exam row of Esami2. Upcoming exams lead with the 46 pt date box and add
 * the pace line and "⋯"; past ones are a plain name, % and bar with a chevron.
 * The 56 pt percentage column is fixed so it lines up down the list.
 */
export const ExamListRow = memo(function ExamListRow({
  name,
  date,
  daysLeft,
  completion,
  paceLine,
  behind = false,
  missing = false,
  showDivider,
  barDelay,
  onPress,
  onMore,
}: ExamListRowProps) {
  const theme = useTheme();
  const past = daysLeft < 0;
  const percent = Math.round(completion * 100);
  const when = examWhenLine(date, daysLeft);
  const line = missing ? 'manca il programma' : paceLine;

  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onMore}
      delayLongPress={350}
      accessibilityRole="button"
      // iOS folds the inner "more" button into this row, so expose it as an action too.
      accessibilityActions={[{ name: 'longpress', label: 'Altre azioni' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'longpress') onMore();
      }}
      accessibilityLabel={`${name}, ${when}, ${percent}% preparato${line ? `, ${line}` : ''}${behind ? ', in ritardo' : ''}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderTopWidth: showDivider ? theme.borderWidth.hairline : 0,
        borderTopColor: theme.colors.border,
      }}>
      {past ? null : <ExamDateBox date={date} behind={behind} />}

      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={theme.typeV2.rowTitle}>
          {name}
        </Text>
        <Text style={{ ...theme.typeV2.meta, color: theme.colors.textSubtle, marginTop: 1 }}>{when}</Text>
        {missing ? (
          <Text
            style={{
              ...theme.typeV2.metaLabel,
              lineHeight: 17,
              marginTop: 5,
              color: theme.colors.warning,
            }}>
            Manca il programma
          </Text>
        ) : paceLine ? (
          <Text
            style={{
              ...(behind ? theme.typeV2.metaLabel : theme.typeV2.meta),
              lineHeight: 17,
              marginTop: 5,
              // Board: warm when behind, plain text otherwise (not the subtle grey).
              color: behind ? theme.colors.warm : theme.colors.text,
            }}>
            {paceLine}
          </Text>
        ) : null}
      </View>

      <View style={{ width: 56, alignItems: 'flex-end', gap: 6 }}>
        <Text
          style={{
            ...theme.typeV2.rowTitle,
            fontVariant: ['tabular-nums'],
            color: theme.colors.text,
          }}>
          {percent}%
        </Text>
        <View style={{ width: 56 }}>
          <ProgressBar value={completion} height={5} flat delay={barDelay} />
        </View>
      </View>

      {past ? (
        <Icon name="chevron-right" size={16} strokeWidth={2} color={theme.colors.textSubtle} />
      ) : (
        // The -8 margin sits on this wrapper, not on PressableScale's inner view: otherwise the
        // outer Pressable shrinks to 28 pt and hitSlop no longer reaches 44.
        <View style={{ marginRight: -8 }}>
          <PressableScale
            accessible={false}
            onPress={onMore}
            hitSlop={4}
            // 36 pt circle pulled 8 pt into the row's padding, as on the board; hitSlop makes it 44.
            style={{
              width: 36,
              height: 36,
              borderRadius: theme.radius.pill,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Icon name="more" size={20} color={theme.colors.textSubtle} />
          </PressableScale>
        </View>
      )}
    </PressableScale>
  );
});
