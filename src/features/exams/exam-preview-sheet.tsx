import { router } from 'expo-router';
import { View } from 'react-native';

import { AureyMark } from '@/components/ui/aurey-mark';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Stat } from '@/components/ui/stat';
import { Text } from '@/components/ui/text';
import { STAT_LABEL, preparationSummary } from '@/constants/copy';
import { useTheme } from '@/hooks/use-theme';
import type { Exam } from '@/types';
import { formatExamDate } from '@/utils/date';

export type ExamPreviewSheetProps = {
  exam: Exam | null;
  courseName: string;
  daysLeft: number;
  /** 0–1. */
  completion: number;
  topicsRemaining: number;
  onClose: () => void;
};

/**
 * A look at an exam without leaving the list: the two numbers that matter,
 * one line of context, and the things you'd have opened the page to do.
 * The full page is still one tap away — it's where the topic list, notes
 * and everything long lives.
 */
export function ExamPreviewSheet({
  exam,
  courseName,
  daysLeft,
  completion,
  topicsRemaining,
  onClose,
}: ExamPreviewSheetProps) {
  const theme = useTheme();
  const percent = Math.round(completion * 100);

  const go = (action: () => void) => {
    onClose();
    action();
  };

  return (
    <BottomSheet
      visible={exam !== null}
      onClose={onClose}
      title={exam?.name ?? ''}
      sizing="expandable">
      {exam ? (
        <View style={{ gap: theme.spacing.xl }}>
          <View style={{ gap: theme.spacing.xs }}>
            <Text variant="body" tone="muted">
              {courseName ? `${courseName} · ` : ''}
              {formatExamDate(exam.date)}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', gap: theme.spacing.xl }}>
            <Stat value={`${percent}%`} label={STAT_LABEL.preparation} tone="accent" size="lg" />
            <Stat
              value={String(Math.max(daysLeft, 0))}
              label={STAT_LABEL.daysLeft}
              tone={daysLeft <= 7 ? 'attention' : 'neutral'}
              size="lg"
            />
          </View>

          <View style={{ gap: theme.spacing.sm }}>
            <ProgressBar value={completion} />
            <Text variant="caption" tone="muted">
              {preparationSummary(percent, daysLeft)}
            </Text>
            <Text variant="caption" tone="subtle">
              {topicsRemaining === 0
                ? 'Tutti gli argomenti ripassati'
                : `${topicsRemaining} ${topicsRemaining === 1 ? 'argomento rimanente' : 'argomenti rimanenti'}`}
            </Text>
          </View>

          <View style={{ gap: theme.spacing.md }}>
            <Button
              label="Apri scheda esame"
              icon="exam"
              onPress={() =>
                go(() => router.push({ pathname: '/exam/[examId]', params: { examId: exam.id } }))
              }
            />
            <Button
              label="Costruisci piano di studio"
              icon="plan"
              variant="secondary"
              onPress={() =>
                go(() => router.push({ pathname: '/planner', params: { examId: exam.id } }))
              }
            />
            <Button
              label="Chiedi ad Aurey"
              leading={<AureyMark size={18} />}
              variant="secondary"
              onPress={() =>
                go(() =>
                  router.push({
                    pathname: '/assistant',
                    params: { scopeType: 'exam', scopeId: exam.id },
                  }),
                )
              }
            />
          </View>
        </View>
      ) : null}
    </BottomSheet>
  );
}
