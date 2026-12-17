import { router } from 'expo-router';
import { View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Text } from '@/components/ui/text';
import type { ExamProgressEntry } from '@/features/progress/use-progress-data';
import { useTheme } from '@/hooks/use-theme';
import { formatDaysLeft, formatExamDate } from '@/utils/date';

/** The board starts the bars 260 ms in and staggers the rows 70 ms apart. */
const BAR_DELAY = 260;
const BAR_STAGGER = 70;

/** "12 novembre · tra 40 giorni" plus " · in ritardo" when the pace says so. */
function whenLine(entry: ExamProgressEntry, behind: boolean): string {
  const base = `${formatExamDate(entry.exam.date)} · ${formatDaysLeft(entry.progress.daysLeft).toLowerCase()}`;
  return behind ? `${base} · in ritardo` : base;
}

/** "Esami": one row per exam, weakest preparation first, warm bar when behind pace. */
export function ProgressExams({ entries }: { entries: ExamProgressEntry[] }) {
  const theme = useTheme();

  if (entries.length === 0) return null;

  return (
    <View style={{ gap: theme.spacing.sm }}>
      <Text
        accessibilityRole="header"
        style={{
          ...theme.typeV2.sectionLabel,
          color: theme.colors.textSubtle,
          textTransform: 'uppercase',
        }}>
        Esami
      </Text>
      <Card v2 padded={false} style={{ paddingVertical: 4 }}>
        {entries.map((entry, index) => (
          <ExamRow
            key={entry.exam.id}
            entry={entry}
            showDivider={index > 0}
            barDelay={BAR_DELAY + index * BAR_STAGGER}
          />
        ))}
      </Card>
    </View>
  );
}

function ExamRow({
  entry,
  showDivider,
  barDelay,
}: {
  entry: ExamProgressEntry;
  showDivider: boolean;
  barDelay: number;
}) {
  const theme = useTheme();
  const percent = Math.round(entry.progress.completion * 100);
  // A past exam is never "in ritardo": its pace line is moot and its 0% would stay warm forever.
  const behind = entry.pace.behind && entry.progress.daysLeft >= 0;
  const when = whenLine(entry, behind);

  return (
    <PressableScale
      onPress={() => router.push({ pathname: '/exam/[examId]', params: { examId: entry.exam.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${entry.exam.name}, ${percent}% preparato, ${when}`}
      android_ripple={{ color: theme.colors.accentMuted }}
      style={{
        gap: theme.spacing.sm,
        paddingVertical: 14,
        paddingHorizontal: theme.spacing.lg,
        borderTopWidth: showDivider ? theme.borderWidth.hairline : 0,
        borderTopColor: theme.colors.border,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Text numberOfLines={1} style={{ ...theme.typeV2.rowTitle, flex: 1, color: theme.colors.text }}>
          {entry.exam.name}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text
            style={{
              ...theme.typeV2.bodyCompact,
              fontFamily: theme.fontFamily.medium,
              color: theme.colors.textMuted,
              fontVariant: ['tabular-nums'],
            }}>
            {percent}%
          </Text>
          <Icon name="chevron-right" size={16} strokeWidth={2} color={theme.colors.textSubtle} />
        </View>
      </View>
      <ProgressBar
        value={entry.progress.completion}
        height={6}
        flat
        tone={behind ? 'warm' : 'accent'}
        delay={barDelay}
      />
      <Text
        style={{
          ...(behind ? theme.typeV2.metaLabel : theme.typeV2.meta),
          color: behind ? theme.colors.warm : theme.colors.textSubtle,
        }}>
        {when}
      </Text>
    </PressableScale>
  );
}
