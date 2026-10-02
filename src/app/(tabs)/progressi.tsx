import { useBottomTabBarHeight } from 'expo-router/tabs';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { ScreenScaffold } from '@/components/layout/screen-scaffold';
import type { BadgeTone } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ContextMenuSheet } from '@/components/ui/context-menu-sheet';
import { EmptyState } from '@/components/ui/empty-state';
import { hapticFor } from '@/components/ui/haptics';
import { ErrorState } from '@/components/ui/error-state';
import { FadeIn } from '@/components/ui/fade-in';
import { ListRow } from '@/components/ui/list-row';
import { ListSection } from '@/components/ui/list-section';
import { ProgressBar } from '@/components/ui/progress-bar';
import { ProgressRing } from '@/components/ui/progress-ring';
import { SectionHeader } from '@/components/ui/section-header';
import { Skeleton, SkeletonList } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { TopicRow } from '@/components/ui/topic-row';
import { EMPTY, STAT_LABEL } from '@/constants/copy';
import { TopicPreviewSheet } from '@/features/exams/topic-preview-sheet';
import {
  useProgressData,
  type ExamProgressEntry,
  type TopicProgressEntry,
} from '@/features/progress/use-progress-data';
import { useTheme } from '@/hooks/use-theme';
import { topicStatus, type TopicStatus } from '@/services/progress.service';
import { completeSession, ensureSessionForTopic } from '@/services/sessions.service';
import type { Topic } from '@/types';
import { formatDaysLeft, formatExamDate, formatDuration, toISODate } from '@/utils/date';

/** Default length for a review started straight from a list, matching the topic screen. */
const DEFAULT_REVIEW_MINUTES = 25;

const STATUS_TONE: Record<TopicStatus, BadgeTone> = {
  attenzione: 'warm',
  'in-corso': 'neutral',
  consolidato: 'success',
};

export default function ProgressiScreen() {
  const theme = useTheme();
  const tabBarHeight = useBottomTabBarHeight();
  const data = useProgressData();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await data.reload();
    setRefreshing(false);
  };

  return (
    <ScreenScaffold title="Progressi" bottomInset={tabBarHeight} onRefresh={onRefresh} refreshing={refreshing}>
      {data.loading ? (
        <View style={{ gap: theme.spacing.xl, alignItems: 'center' }}>
          <Skeleton width={128} height={128} radius={64} />
          <View style={{ width: '100%', gap: theme.spacing.xl }}>
            <SkeletonList rows={3} />
            <SkeletonList rows={4} />
          </View>
        </View>
      ) : data.error ? (
        <ErrorState onRetry={data.reload} />
      ) : data.empty ? (
        <EmptyState
          title={EMPTY.progress.title}
          description={EMPTY.progress.description}
          actionLabel={EMPTY.progress.action}
          onAction={() => router.push('/add/exam')}
        />
      ) : (
        <>
          <FadeIn>
            <GeneraleSection
              overallCompletion={data.overallCompletion}
              examCount={data.examCount}
              topicCount={data.topicCount}
            />
          </FadeIn>

          <FadeIn delay={50}>
            <EsamiSection entries={data.examEntries} />
          </FadeIn>

          <FadeIn delay={100}>
            <ArgomentiSection entries={data.topicEntries} />
          </FadeIn>

          <FadeIn delay={150}>
            <TempoDiStudioSection
              weeklyPlannedMinutes={data.weeklyPlannedMinutes}
              weeklyPlannedDays={data.weeklyPlannedDays}
              dailyMinutesBudget={data.dailyMinutesBudget}
            />
          </FadeIn>
        </>
      )}
    </ScreenScaffold>
  );
}

/** First letter up, the rest untouched — Italian sentence case. */
function capitalizeFirst(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * 1. GENERALE — the one place a big number is allowed: overall mastery.
 *
 * Laid out across rather than down. Stacked — ring, caption, two figures —
 * it ate half the screen before showing a single exam, and the page's whole
 * point is the comparison *between* exams. Beside the ring there's now room
 * for the sentence that says what the average is an average *of*, which is
 * the one thing a bare percentage can't tell you.
 */
function GeneraleSection({
  overallCompletion,
  examCount,
  topicCount,
}: {
  overallCompletion: number;
  examCount: number;
  topicCount: number;
}) {
  const theme = useTheme();

  const pill = (text: string) => (
    <View
      key={text}
      style={{
        paddingHorizontal: theme.spacing.md,
        paddingVertical: 5,
        borderRadius: theme.radius.pill,
        backgroundColor: theme.colors.muted,
      }}>
      <Text variant="caption" tone="muted" style={{ fontSize: 13 }}>
        {text}
      </Text>
    </View>
  );

  return (
    <Card
      elevation="md"
      style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.lg }}>
      <ProgressRing value={overallCompletion} size={96} strokeWidth={10} />
      <View style={{ flex: 1, gap: theme.spacing.xs }}>
        {/* The shared constant is lowercase because elsewhere it's a stat
            label under a figure. Here it's the card's heading, so it takes
            a capital — on the first word only. `textTransform: 'capitalize'`
            would give "Preparazione Media", which is English title case, not
            Italian. */}
        <Text variant="heading">{capitalizeFirst(STAT_LABEL.averagePreparation)}</Text>
        <Text variant="caption" tone="muted">
          {/* Says which exams it covers. The number is an average over the
              topics of the exams still ahead — without that sentence it
              could plausibly be read as "of everything you've ever done". */}
          {examCount === 1
            ? 'Sugli argomenti dell’esame ancora da sostenere.'
            : `Sugli argomenti dei ${examCount} esami ancora da sostenere.`}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, marginTop: 4 }}>
          {pill(`${examCount} ${examCount === 1 ? 'esame' : 'esami'}`)}
          {pill(`${topicCount} ${topicCount === 1 ? 'argomento' : 'argomenti'}`)}
        </View>
      </View>
    </Card>
  );
}

/** 2. ESAMI — one row per exam, weakest preparation first. */
function EsamiSection({ entries }: { entries: ExamProgressEntry[] }) {
  const theme = useTheme();

  if (entries.length === 0) return null;

  return (
    <View style={{ gap: theme.spacing.md }}>
      <SectionHeader icon="exam" title="Esami" />
      <Card style={{ gap: theme.spacing.lg }}>
        {entries.map((entry, index) => (
          <View key={entry.exam.id} style={{ gap: theme.spacing.sm }}>
            {index > 0 ? (
              <View
                style={{
                  height: theme.borderWidth.hairline,
                  backgroundColor: theme.colors.border,
                  marginBottom: theme.spacing.xs,
                }}
              />
            ) : null}
            <ExamProgressRow entry={entry} />
          </View>
        ))}
      </Card>
    </View>
  );
}

function ExamProgressRow({ entry }: { entry: ExamProgressEntry }) {
  const theme = useTheme();
  const percent = Math.round(entry.progress.completion * 100);

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/exam/[examId]', params: { examId: entry.exam.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${entry.exam.name}${entry.courseName && entry.courseName !== entry.exam.name ? `, ${entry.courseName}` : ''}, ${percent}% preparato`}
      android_ripple={{ color: theme.colors.accentMuted }}
      style={({ pressed }) => ({ gap: theme.spacing.sm, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: theme.spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Text variant="bodyMedium">{entry.exam.name}</Text>
          {entry.courseName && entry.courseName !== entry.exam.name ? (
            <Text variant="caption" tone="muted">
              {entry.courseName}
            </Text>
          ) : null}
        </View>
        <Text variant="bodyMedium" tone="muted">
          {percent}%
        </Text>
      </View>
      <ProgressBar value={entry.progress.completion} />
      {/* The bar says how far along; this says how much time there is to
          cover the rest. One without the other is half an answer: 19% is
          calm at 25 giorni and a problem at 3. */}
      <Text variant="caption" tone="subtle">
        {formatExamDate(entry.exam.date)} · {formatDaysLeft(entry.progress.daysLeft).toLowerCase()}
      </Text>
    </Pressable>
  );
}

/** 3. ARGOMENTI — the heart of "misura i progressi, non le ore": mastery per topic, across every course. */
function ArgomentiSection({ entries }: { entries: TopicProgressEntry[] }) {
  const theme = useTheme();
  const [preview, setPreview] = useState<TopicProgressEntry | null>(null);
  const [menuEntry, setMenuEntry] = useState<TopicProgressEntry | null>(null);

  if (entries.length === 0) return null;

  const menuTopic = menuEntry?.topic ?? null;

  return (
    <View style={{ gap: theme.spacing.md }}>
      {/* "Da riprendere", not "Argomenti". The list is already sorted
          weakest-first, so its name may as well say what it's for: these
          are the ones to go back to, not an inventory of everything. */}
      <SectionHeader icon="topic" title="Da riprendere" />
      <Card padded={false} style={{ overflow: 'hidden' }}>
        {entries.map((entry, index) => {
          const status = topicStatus(entry.topic.mastery);
          return (
            <TopicRow
              key={entry.topic.id}
              title={entry.topic.title}
              subtitle={entry.courseName || entry.examName}
              masteryPercent={Math.round((entry.topic.mastery / 4) * 100)}
              statusLabel={status.label}
              statusTone={STATUS_TONE[status.status]}
              showDivider={index > 0}
              onPress={() => setPreview(entry)}
              onLongPress={() => setMenuEntry(entry)}
            />
          );
        })}
      </Card>

      <TopicPreviewSheet
        topic={preview?.topic ?? null}
        subtitle={preview ? preview.courseName || preview.examName : undefined}
        onClose={() => setPreview(null)}
        onStudy={(topic) => void studyTopic(topic)}
      />

      <ContextMenuSheet
        visible={menuEntry !== null}
        onClose={() => setMenuEntry(null)}
        title={menuTopic?.title ?? ''}
        actions={
          menuTopic
            ? [
                {
                  icon: 'play',
                  label: 'Studia',
                  onPress: () => void studyTopic(menuTopic),
                },
                {
                  icon: 'check',
                  label: 'Quiz',
                  subtitle: 'L’unica cosa che muove la padronanza',
                  onPress: () =>
                    router.push({ pathname: '/quiz/[topicId]', params: { topicId: menuTopic.id } }),
                },
                {
                  icon: 'clock',
                  label: 'Segna come ripassato',
                  subtitle: 'Registra un ripasso di oggi, senza toccare la padronanza',
                  onPress: () => void markTopicReviewed(menuTopic),
                },
              ]
            : []
        }
      />
    </View>
  );
}

/** Opens a timed session on this topic, creating today's slot if there isn't one. */
async function studyTopic(topic: Topic): Promise<void> {
  const session = await ensureSessionForTopic({
    topicId: topic.id,
    examId: topic.examId,
    title: `Ripassa ${topic.title}`,
    date: toISODate(new Date()),
    durationMinutes: DEFAULT_REVIEW_MINUTES,
  });
  router.push({ pathname: '/session/[sessionId]', params: { sessionId: session.id } });
}

/**
 * "Ripassato" records a completed session for today — it deliberately does
 * *not* move the mastery percentage. Only a quiz does that, and that rule
 * is the whole reason the number means anything (see the app guide); a
 * button that quietly inflated it would make preparation unfalsifiable.
 */
async function markTopicReviewed(topic: Topic): Promise<void> {
  const session = await ensureSessionForTopic({
    topicId: topic.id,
    examId: topic.examId,
    title: `Ripassa ${topic.title}`,
    date: toISODate(new Date()),
    durationMinutes: DEFAULT_REVIEW_MINUTES,
  });
  await completeSession(session.id);
  void hapticFor('completed');
}

/**
 * 4. TEMPO DI STUDIO — deliberately last, deliberately quiet. No ring, no
 * big number, no streaks: a single grouped info row. Examly measures
 * mastery, not hours — this section exists so the data isn't hidden, not to
 * compete with it.
 */
function TempoDiStudioSection({
  weeklyPlannedMinutes,
  weeklyPlannedDays,
  dailyMinutesBudget,
}: {
  weeklyPlannedMinutes: number;
  weeklyPlannedDays: number;
  dailyMinutesBudget: number;
}) {
  return (
    <ListSection
      title="Tempo di studio"
      footer="Le ore dicono quanto hai studiato, non quanto sai: per questo qui restano sullo sfondo.">
      <ListRow
        icon="clock"
        title="Questa settimana"
        value={
          weeklyPlannedDays === 0
            ? 'Nessuna sessione'
            : `${weeklyPlannedDays} ${weeklyPlannedDays === 1 ? 'sessione' : 'sessioni'}`
        }
      />
      <ListRow
        icon="plan"
        title="Minuti pianificati"
        value={weeklyPlannedDays === 0 ? '—' : formatDuration(weeklyPlannedMinutes)}
      />
      <ListRow icon="check" title="Ritmo abituale" value={`${formatDuration(dailyMinutesBudget)} al giorno`} />
    </ListSection>
  );
}
