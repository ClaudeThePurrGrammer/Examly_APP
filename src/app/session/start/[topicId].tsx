import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { LoadingState } from '@/components/ui/loading-state';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Text } from '@/components/ui/text';
import { StartDurationPicker } from '@/features/session/start-duration-picker';
import { useTheme } from '@/hooks/use-theme';
import { ensureSessionForTopic } from '@/services/sessions.service';
import { getTopics } from '@/services/topics.service';
import type { Topic } from '@/types';
import { formatDuration, toISODate } from '@/utils/date';

const pad = (n: number) => String(n).padStart(2, '0');

/** Starts a timed session on one topic, duration adjustable first. Reachable from the topic detail flow and from an Aurey `start_session` action card's "Modifica". */
export default function StartSessionScreen() {
  const { topicId, minutes } = useLocalSearchParams<{ topicId: string; minutes?: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [topic, setTopic] = useState<Topic | null>(null);
  const [duration, setDuration] = useState(25);
  // Captured once so "Finisci verso le" doesn't tick while the sheet is open.
  const [openedAt] = useState(() => Date.now());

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

  const end = new Date(openedAt + duration * 60000);

  return (
    // The board has no top Annulla/Inizia bar: the title sits in the body and the one
    // Inizia / Annulla pair lives at the bottom, so this screen draws its own layout
    // instead of FormSheetScaffold (whose bar would duplicate both actions).
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        padding: theme.spacing.xl,
        paddingBottom: theme.spacing.xl + insets.bottom,
        gap: theme.spacing.lg,
      }}>
      <Text accessibilityRole="header" style={theme.typeV2.pageTitle}>
        Avvia sessione
      </Text>
      {topic === null ? (
        <LoadingState label="Carico l'argomento…" fill={false} />
      ) : (
        <>
          <Text style={theme.typeV2.rowTitle} tone="muted" numberOfLines={2}>
            {topic.title}
          </Text>

          <View style={{ alignItems: 'center', gap: theme.spacing.sm }}>
            <ProgressRing
              value={duration / 60}
              size={152}
              strokeWidth={10}
              label={
                <Text style={theme.typeV2.bigStat}>
                  {duration < 60 ? `${duration}'` : formatDuration(duration)}
                </Text>
              }
            />
            <Text style={theme.typeV2.rowTitle}>{formatDuration(duration)} di studio</Text>
            <Text style={theme.typeV2.meta} tone="muted">
              Finisci verso le {pad(end.getHours())}:{pad(end.getMinutes())}. Il timer parte subito.
            </Text>
          </View>

          <View style={{ gap: theme.spacing.sm }}>
            <Text style={theme.typeV2.sectionLabel} tone="muted">
              DURATA
            </Text>
            <StartDurationPicker value={duration} onChange={setDuration} />
          </View>

          <Button label="Inizia sessione" onPress={submit} />
          <Button label="Annulla" variant="secondary" onPress={() => router.back()} />
        </>
      )}
    </ScrollView>
  );
}
