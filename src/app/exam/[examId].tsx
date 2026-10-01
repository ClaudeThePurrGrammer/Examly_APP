import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { LinearTransition } from 'react-native-reanimated';

import { ScreenScaffold } from '@/components/layout/screen-scaffold';
import { AureyMark } from '@/components/ui/aurey-mark';
import { type BadgeTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ContextMenuSheet } from '@/components/ui/context-menu-sheet';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FadeIn } from '@/components/ui/fade-in';
import { IconButton } from '@/components/ui/icon-button';
import { ProgressRing } from '@/components/ui/progress-ring';
import { SectionHeader } from '@/components/ui/section-header';
import { SkeletonList } from '@/components/ui/skeleton';
import { Stat } from '@/components/ui/stat';
import { Text } from '@/components/ui/text';
import { TopicRow } from '@/components/ui/topic-row';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { EMPTY, STAT_LABEL, preparationSummary } from '@/constants/copy';
import { TopicPreviewSheet } from '@/features/exams/topic-preview-sheet';
import { useTheme } from '@/hooks/use-theme';
import { computeExamProgress, topicStatus, type TopicStatus } from '@/services/progress.service';
import { getCourses, getExams } from '@/services/semester.service';
import { ensureSessionForTopic } from '@/services/sessions.service';
import { ensureTopicsForExams, sortByPriority } from '@/services/topics.service';
import type { Course, Exam, Topic } from '@/types';
import { formatDaysLeftShort, formatExamDate, toISODate } from '@/utils/date';

const STATUS_TONE: Record<TopicStatus, BadgeTone> = {
  attenzione: 'warm',
  'in-corso': 'neutral',
  consolidato: 'success',
};

/** Below this many days the exam date stops being neutral information. */
const DEADLINE_CLOSE_DAYS = 7;
/** Default focus length when starting straight from a topic, matching the product's own example. */
const DEFAULT_SESSION_MINUTES = 25;

export default function ExamDetailScreen() {
  const { examId } = useLocalSearchParams<{ examId: string }>();
  const theme = useTheme();
  const reducedMotion = useReducedMotion();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [exam, setExam] = useState<Exam | null>(null);
  const [course, setCourse] = useState<Course | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [preview, setPreview] = useState<Topic | null>(null);
  const [menuTopic, setMenuTopic] = useState<Topic | null>(null);

  const load = useCallback(async () => {
    try {
      const [exams, courses] = await Promise.all([getExams(), getCourses()]);
      const foundExam = exams.find((candidate) => candidate.id === examId) ?? null;
      const allTopics = await ensureTopicsForExams(exams);

      setExam(foundExam);
      setCourse(foundExam ? (courses.find((c) => c.id === foundExam.courseId) ?? null) : null);
      setTopics(foundExam ? allTopics.filter((topic) => topic.examId === foundExam.id) : []);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [examId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  /** Same contract as everywhere else: a session on this topic, today. */
  const startSession = async (topic: Topic) => {
    if (!exam) return;
    const session = await ensureSessionForTopic({
      topicId: topic.id,
      examId: exam.id,
      title: `Ripassa ${topic.title}`,
      date: toISODate(new Date()),
      durationMinutes: DEFAULT_SESSION_MINUTES,
    });
    router.push({ pathname: '/session/[sessionId]', params: { sessionId: session.id } });
  };

  const progress = exam ? computeExamProgress(exam, topics) : null;
  const sortedTopics = sortByPriority(topics);
  const percent = progress ? Math.round(progress.completion * 100) : 0;
  const deadlineClose = progress !== null && progress.daysLeft <= DEADLINE_CLOSE_DAYS;

  return (
    <ScreenScaffold
      title={exam?.name ?? 'Esame'}
      // Same name twice ("Programmazione II · Programmazione II") is what
      // you get when the exam is named after its course, which is the norm.
      subtitle={course && course.name.trim() !== exam?.name.trim() ? course.name : undefined}
      showsBackButton
      onRefresh={exam ? onRefresh : undefined}
      refreshing={refreshing}
      headerActions={
        exam ? (
          <IconButton
            icon="plus"
            label="Aggiungi argomento"
            onPress={() => router.push({ pathname: '/add/topic', params: { examId: exam.id } })}
          />
        ) : undefined
      }>
      {loading ? (
        <SkeletonList rows={3} />
      ) : error ? (
        <ErrorState onRetry={load} />
      ) : !exam || !progress ? (
        <EmptyState
          title="Esame non trovato"
          description="Potrebbe essere stato rimosso."
          actionLabel="Torna indietro"
          actionIcon="chevron-left"
          onAction={() => router.back()}
        />
      ) : (
        <>
          {/* The one dominant element on the page: how ready this exam is. */}
          <FadeIn>
            <Card elevation="md" style={{ alignItems: 'center', gap: theme.spacing.lg }}>
              {/* The percentage lives in the ring's middle, so the `Stat`
                   that repeated it right underneath is gone and only its
                   label stays, as the ring's caption. What's left beside it
                   is the one number the ring can't show: the countdown. */}
              <ProgressRing value={progress.completion} size={132} />
              <Text
                variant="label"
                tone="muted"
                style={{ marginTop: -theme.spacing.sm, textTransform: 'uppercase' }}>
                {STAT_LABEL.preparation}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'center',
                  gap: theme.spacing['2xl'],
                }}>
                <Stat
                  value={formatDaysLeftShort(progress.daysLeft)}
                  label={STAT_LABEL.daysLeft}
                  // The warm family's "a deadline is close" meaning.
                  tone={deadlineClose ? 'attention' : 'neutral'}
                  caption={formatExamDate(exam.date)}
                  align="center"
                />
              </View>
              <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
                {preparationSummary(percent, progress.daysLeft)}
              </Text>
            </Card>
          </FadeIn>

          <View style={{ gap: theme.spacing.md }}>
            <SectionHeader
              icon="topic"
              title="Argomenti"
              actionLabel={sortedTopics.length > 0 ? 'Aggiungi' : undefined}
              onAction={
                sortedTopics.length > 0
                  ? () => router.push({ pathname: '/add/topic', params: { examId: exam.id } })
                  : undefined
              }
            />
            {sortedTopics.length === 0 ? (
              <EmptyState
                compact
                title={EMPTY.examTopics.title}
                description={EMPTY.examTopics.description}
                actionLabel={EMPTY.examTopics.action}
                actionIcon="plus"
                onAction={() => router.push({ pathname: '/add/topic', params: { examId: exam.id } })}
              />
            ) : (
              <Card padded={false} style={{ overflow: 'hidden' }}>
                {sortedTopics.map((topic, index) => {
                  const status = topicStatus(topic.mastery);
                  return (
                    <FadeIn
                      key={topic.id}
                      delay={Math.min(index * 30, 240)}
                      layout={
                        reducedMotion
                          ? undefined
                          : LinearTransition.springify()
                              .damping(theme.motion.spring.smooth.damping)
                              .stiffness(theme.motion.spring.smooth.stiffness)
                              .mass(theme.motion.spring.smooth.mass)
                      }>
                      <TopicRow
                        title={topic.title}
                        masteryPercent={Math.round((topic.mastery / 4) * 100)}
                        statusLabel={status.label}
                        statusTone={STATUS_TONE[status.status]}
                        showDivider={index > 0}
                        // Tap previews without leaving the exam; the full
                        // page (notes, material, past chats) is one more tap.
                        onPress={() => setPreview(topic)}
                        onLongPress={() => setMenuTopic(topic)}
                      />
                    </FadeIn>
                  );
                })}
              </Card>
            )}
          </View>

          {/* The two AI tools live here rather than in a list on Home: they
              only mean something once you're looking at a specific exam. */}
          <View style={{ gap: theme.spacing.md }}>
            <Button
              label="Costruisci piano di studio"
              icon="plan"
              onPress={() => router.push({ pathname: '/planner', params: { examId: exam.id } })}
            />
            <Button
              label="Materiale di studio"
              icon="copy"
              variant="secondary"
              onPress={() => router.push('/materials')}
            />
          </View>

          <TopicPreviewSheet
            topic={preview}
            subtitle={exam.name}
            onClose={() => setPreview(null)}
            onStudy={startSession}
          />

          <ContextMenuSheet
            visible={menuTopic !== null}
            onClose={() => setMenuTopic(null)}
            title={menuTopic?.title ?? ''}
            actions={
              menuTopic
                ? [
                    {
                      icon: 'topic',
                      label: 'Apri scheda',
                      onPress: () =>
                        router.push({
                          pathname: '/topic/[topicId]',
                          params: { topicId: menuTopic.id },
                        }),
                    },
                    { icon: 'play', label: 'Studia ora', onPress: () => startSession(menuTopic) },
                    {
                      icon: 'check',
                      label: 'Fai il quiz',
                      subtitle: 'È il quiz che muove la padronanza',
                      onPress: () =>
                        router.push({
                          pathname: '/quiz/[topicId]',
                          params: { topicId: menuTopic.id },
                        }),
                    },
                    {
                      leading: <AureyMark size={16} />,
                      label: 'Chiedi ad Aurey',
                      onPress: () =>
                        router.push({
                          pathname: '/assistant',
                          params: { scopeType: 'topic', scopeId: menuTopic.id },
                        }),
                    },
                  ]
                : []
            }
          />
        </>
      )}
    </ScreenScaffold>
  );
}
