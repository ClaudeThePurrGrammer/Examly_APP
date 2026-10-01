import { router } from 'expo-router';
import { View } from 'react-native';

import { Badge, type BadgeTone } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Text } from '@/components/ui/text';
import { topicMasterySummary } from '@/constants/copy';
import { useTheme } from '@/hooks/use-theme';
import { topicStatus, type TopicStatus } from '@/services/progress.service';
import type { Topic } from '@/types';

const STATUS_TONE: Record<TopicStatus, BadgeTone> = {
  attenzione: 'warm',
  'in-corso': 'neutral',
  consolidato: 'success',
};

export type TopicPreviewSheetProps = {
  topic: Topic | null;
  /** Where it sits — the exam, or the course, whichever the caller has. */
  subtitle?: string;
  onClose: () => void;
  /** Starts a timed session on this topic. */
  onStudy: (topic: Topic) => void;
};

/**
 * An argomento at a glance: how far along it is, what that means, and the
 * two things you'd actually do next. Opening the full page (notes,
 * material, past conversations) stays available — that content is long,
 * which is exactly why it isn't in here.
 */
export function TopicPreviewSheet({ topic, subtitle, onClose, onStudy }: TopicPreviewSheetProps) {
  const theme = useTheme();
  const status = topic ? topicStatus(topic.mastery) : null;
  const percent = topic ? Math.round((topic.mastery / 4) * 100) : 0;

  const go = (action: () => void) => {
    onClose();
    action();
  };

  return (
    <BottomSheet visible={topic !== null} onClose={onClose} title={topic?.title ?? ''}>
      {topic && status ? (
        <View style={{ gap: theme.spacing.xl }}>
          <View style={{ alignItems: 'center', gap: theme.spacing.md }}>
            <ProgressRing value={topic.mastery / 4} />
            <Badge label={status.label} tone={STATUS_TONE[status.status]} />
            {subtitle ? (
              <Text variant="caption" tone="muted">
                {subtitle}
              </Text>
            ) : null}
            <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
              {topicMasterySummary(percent)}
            </Text>
          </View>

          <View style={{ gap: theme.spacing.md }}>
            <Button label="Studia ora" icon="play" onPress={() => go(() => onStudy(topic))} />
            <Button
              label="Fai il quiz"
              icon="check"
              variant="secondary"
              onPress={() =>
                go(() => router.push({ pathname: '/quiz/[topicId]', params: { topicId: topic.id } }))
              }
            />
            <Button
              label="Apri scheda argomento"
              icon="topic"
              variant="secondary"
              onPress={() =>
                go(() => router.push({ pathname: '/topic/[topicId]', params: { topicId: topic.id } }))
              }
            />
          </View>
        </View>
      ) : null}
    </BottomSheet>
  );
}
