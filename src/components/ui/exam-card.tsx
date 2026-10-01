import { memo } from 'react';
import { View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import type { ISODate } from '@/types';
import { formatDaysLeftShort, formatExamDate } from '@/utils/date';

export type ExamCardProps = {
  examName: string;
  courseName: string;
  date: ISODate;
  daysLeft: number;
  /** 0–1. */
  completion: number;
  topicsRemaining: number;
  onPress: () => void;
  /** Opens a contextual menu with the row's primary actions — see `esami.tsx`. */
  onLongPress?: () => void;
};

/** One exam in the Esami list: name, date, countdown, preparation, what's left. */
export const ExamCard = memo(function ExamCard({
  examName,
  courseName,
  date,
  daysLeft,
  completion,
  topicsRemaining,
  onPress,
  onLongPress,
}: ExamCardProps) {
  const theme = useTheme();
  const percent = Math.round(completion * 100);
  const topicsLabel =
    topicsRemaining === 0
      ? 'tutti gli argomenti ripassati'
      : `${topicsRemaining} ${topicsRemaining === 1 ? 'argomento rimanente' : 'argomenti rimanenti'}`;

  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={`${examName}${courseName && courseName !== examName ? `, ${courseName}` : ''}, ${formatExamDate(date)}, ${percent}% preparato, ${topicsLabel}`}
      android_ripple={{ color: theme.colors.accentMuted }}>
      <Card style={{ gap: theme.spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="heading">{examName}</Text>
            {courseName && courseName !== examName ? (
              <Text variant="caption" tone="muted">
                {courseName}
              </Text>
            ) : null}
          </View>
          <Icon name="chevron-right" size={16} color={theme.colors.textSubtle} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
          <Icon name="calendar" size={14} color={theme.colors.textSubtle} />
          <Text variant="caption" tone="muted">
            {formatExamDate(date)}
          </Text>
          {/* Within a week the countdown switches to the warm family — "this
              one is close", the second of its three allowed meanings. */}
          <Badge label={formatDaysLeftShort(daysLeft)} tone={daysLeft <= 7 ? 'warm' : 'neutral'} />
        </View>

        <View style={{ gap: theme.spacing.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="caption" tone="muted">
              Preparazione
            </Text>
            <Text variant="bodyMedium">{percent}%</Text>
          </View>
          <ProgressBar value={completion} />
        </View>

        <Text variant="caption" tone="muted">
          {topicsRemaining === 0
            ? 'Tutti gli argomenti ripassati'
            : `${topicsRemaining} ${topicsRemaining === 1 ? 'argomento rimanente' : 'argomenti rimanenti'}`}
        </Text>
      </Card>
    </PressableScale>
  );
});
