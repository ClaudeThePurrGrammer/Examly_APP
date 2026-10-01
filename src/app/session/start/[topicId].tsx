import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { FormSheetScaffold } from '@/components/layout/form-sheet-scaffold';
import { LoadingState } from '@/components/ui/loading-state';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { ensureSessionForTopic } from '@/services/sessions.service';
import { getTopics } from '@/services/topics.service';
import type { Topic } from '@/types';
import { formatDuration, toISODate } from '@/utils/date';

const DURATION_OPTIONS = [15, 25, 45, 60];

/** Starts a timed session on one topic, duration adjustable first. Reachable from the topic detail flow and from an Aurey `start_session` action card's "Modifica". */
export default function StartSessionScreen() {
  const { topicId, minutes } = useLocalSearchParams<{ topicId: string; minutes?: string }>();
  const theme = useTheme();
  const [topic, setTopic] = useState<Topic | null>(null);
  const [duration, setDuration] = useState(25);

  useFocusEffect(
    useCallback(() => {
      const proposed = Number.parseInt(minutes ?? '', 10);
      if (Number.isFinite(proposed) && proposed > 0) setDuration(proposed);
      getTopics().then((topics) => setTopic(topics.find((candidate) => candidate.id === topicId) ?? null));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [topicId]),
  );

  const submit = async () => {
    if (!topic) return;
    const session = await ensureSessionForTopic({
      topicId: topic.id,
      examId: topic.examId,
      title: `Ripassa ${topic.title}`,
      date: toISODate(new Date()),
      durationMinutes: duration,
    });
    router.replace({ pathname: '/session/[sessionId]', params: { sessionId: session.id } });
  };

  return (
    <FormSheetScaffold
      title="Avvia sessione"
      onCancel={() => router.back()}
      onSave={submit}
      saveLabel="Inizia"
      saveDisabled={topic === null}>
      {topic === null ? (
        <LoadingState label="Carico l'argomento…" fill={false} />
      ) : (
        <>
          <Text variant="body" tone="muted">
            {topic.title}
          </Text>
          <View style={{ gap: theme.spacing.sm }}>
            <Text variant="label" tone="muted">
              DURATA
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
              {DURATION_OPTIONS.map((option) => (
                <Chip
                  key={option}
                  label={formatDuration(option)}
                  selected={duration === option}
                  onPress={() => setDuration(option)}
                />
              ))}
            </View>
          </View>
        </>
      )}
    </FormSheetScaffold>
  );
}
