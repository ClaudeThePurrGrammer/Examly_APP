import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { ScreenScaffold } from '@/components/layout/screen-scaffold';
import { AureyMark } from '@/components/ui/aurey-mark';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ContextMenuSheet } from '@/components/ui/context-menu-sheet';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FadeIn } from '@/components/ui/fade-in';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ProgressRing } from '@/components/ui/progress-ring';
import { SectionHeader, type SectionHeaderProps } from '@/components/ui/section-header';
import { SkeletonList } from '@/components/ui/skeleton';
import { Stat } from '@/components/ui/stat';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { EMPTY, STAT_LABEL, topicMasterySummary } from '@/constants/copy';
import { getThread } from '@/features/aurey/aurey-store';
import { useTheme } from '@/hooks/use-theme';
import { getPreferences } from '@/services/preferences.service';
import { topicStatus, type TopicStatus } from '@/services/progress.service';
import { getCourses, getExams } from '@/services/semester.service';
import { ensureSessionForTopic, getSessions } from '@/services/sessions.service';
import { findUpcomingSessionsForTopic, type TopicSessionOccurrence } from '@/services/study-plan.service';
import { ensureTopicsForExams, updateTopicNotes } from '@/services/topics.service';
import type { Course, Exam, Topic } from '@/types';
import { formatDuration, formatExamDate, toISODate } from '@/utils/date';

type AureyConversation = { sessionId: string; date: string };

/** Default focus length when starting straight from a topic, matching the product's own example. */
const DEFAULT_SESSION_MINUTES = 25;

const STATUS_TONE: Record<TopicStatus, BadgeTone> = {
  attenzione: 'warm',
  'in-corso': 'neutral',
  consolidato: 'success',
};

export default function TopicDetailScreen() {
  const { topicId } = useLocalSearchParams<{ topicId: string }>();
  const theme = useTheme();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);
  const [course, setCourse] = useState<Course | null>(null);
  const [sessions, setSessions] = useState<TopicSessionOccurrence[]>([]);
  const [notes, setNotes] = useState('');
  const [conversations, setConversations] = useState<AureyConversation[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [exams, courses, preferences] = await Promise.all([
        getExams(),
        getCourses(),
        getPreferences(),
      ]);
      const allTopics = await ensureTopicsForExams(exams);
      const foundTopic = allTopics.find((candidate) => candidate.id === topicId) ?? null;
      const foundExam = foundTopic ? (exams.find((e) => e.id === foundTopic.examId) ?? null) : null;

      setTopic(foundTopic);
      setNotes(foundTopic?.notes ?? '');
      setExam(foundExam);
      setCourse(foundExam ? (courses.find((c) => c.id === foundExam.courseId) ?? null) : null);
      setSessions(
        foundTopic && foundExam
          ? findUpcomingSessionsForTopic(
              foundTopic,
              foundExam,
              allTopics.filter((t) => t.examId === foundExam.id),
              preferences,
            )
          : [],
      );
      setError(false);

      // Every real (not just predicted) session on this topic that ended up
      // with an actual conversation — the rest of the app never fetches
      // Aurey threads eagerly like this, but there's no other way to know
      // which sessions have one worth surfacing here.
      if (foundTopic) {
        const allSessions = await getSessions();
        const topicSessions = allSessions.filter((candidate) => candidate.topicId === foundTopic.id);
        const withThreads = await Promise.all(
          topicSessions.map(async (candidate) => {
            const thread = await getThread({ sessionId: candidate.id });
            return thread.messages.length > 0 ? { sessionId: candidate.id, date: candidate.date } : null;
          }),
        );
        setConversations(
          withThreads
            .filter((entry): entry is AureyConversation => entry !== null)
            .sort((a, b) => b.date.localeCompare(a.date)),
        );
      } else {
        setConversations([]);
      }
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [topicId]);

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

  const saveNotes = async () => {
    if (!topic || notes === topic.notes) return;
    await updateTopicNotes(topic.id, notes);
    setTopic({ ...topic, notes });
  };

  const startSession = async () => {
    if (!topic || !exam) return;
    const today = toISODate(new Date());
    // If today already has a planned slot for this topic, honor its duration.
    const todaysSlot = sessions.find((occurrence) => occurrence.date === today);

    const session = await ensureSessionForTopic({
      topicId: topic.id,
      examId: exam.id,
      title: `Ripassa ${topic.title}`,
      date: today,
      durationMinutes: todaysSlot?.durationMinutes ?? DEFAULT_SESSION_MINUTES,
    });

    router.push({ pathname: '/session/[sessionId]', params: { sessionId: session.id } });
  };

  const openQuiz = () => {
    if (!topic) return;
    router.push({ pathname: '/quiz/[topicId]', params: { topicId: topic.id } });
  };

  const status = topic ? topicStatus(topic.mastery) : null;
  const masteryPercent = topic ? Math.round((topic.mastery / 4) * 100) : 0;
  // Most students name the exam after its course, so printing both gave
  // "Programmazione II · Programmazione II". Same name, said once.
  const subtitle = exam
    ? course && course.name.trim() !== exam.name.trim()
      ? `${exam.name} · ${course.name}`
      : exam.name
    : undefined;

  return (
    <ScreenScaffold
      title={topic?.title ?? 'Argomento'}
      subtitle={subtitle}
      showsBackButton
      onRefresh={topic ? onRefresh : undefined}
      refreshing={refreshing}
      headerActions={
        topic ? (
          <IconButton icon="expand" label="Altre azioni" onPress={() => setMenuOpen(true)} />
        ) : undefined
      }>
      {loading ? (
        <SkeletonList rows={4} />
      ) : error ? (
        <ErrorState onRetry={load} />
      ) : !topic || !status ? (
        <EmptyState
          title="Argomento non trovato"
          description="Potrebbe essere stato rimosso."
          actionLabel="Torna indietro"
          actionIcon="chevron-left"
          onAction={() => router.back()}
        />
      ) : (
        <>
          {/* The one dominant element: how well this argomento is known. */}
          <FadeIn>
            <Card elevation="md" style={{ alignItems: 'center', gap: theme.spacing.md }}>
              {/* The ring already carries the number in its middle, so the
                   `Stat` that used to sit under it repeated "50%" twice
                   within 100pt. Only its label survives, as the ring's
                   caption. */}
              <ProgressRing value={topic.mastery / 4} size={132} />
              <Text variant="label" tone="muted" style={{ textTransform: 'uppercase' }}>
                {STAT_LABEL.mastery}
              </Text>
              <Badge label={status.label} tone={STATUS_TONE[status.status]} />
              <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
                {topicMasterySummary(masteryPercent)}
              </Text>
            </Card>
          </FadeIn>

          <Section title="Sessioni di studio collegate" icon="plan">
            {sessions.length === 0 ? (
              <EmptyState
                compact
                title={EMPTY.topicSessions.title}
                description={EMPTY.topicSessions.description}
                actionLabel={EMPTY.topicSessions.action}
                actionIcon="play"
                onAction={startSession}
              />
            ) : (
              <View style={{ gap: theme.spacing.sm }}>
                {sessions.map((session, index) => (
                  <View
                    key={session.date}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: theme.spacing.sm,
                      paddingTop: index > 0 ? theme.spacing.sm : 0,
                      borderTopWidth: index > 0 ? theme.borderWidth.hairline : 0,
                      borderTopColor: theme.colors.border,
                    }}>
                    <Icon name="clock" size={16} color={theme.colors.textSubtle} />
                    <Text variant="bodyMedium" style={{ flex: 1 }}>
                      {formatExamDate(session.date)}
                    </Text>
                    <Text variant="caption" tone="muted">
                      {formatDuration(session.durationMinutes)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </Section>

          <Section title="Materiale collegato" icon="copy">
            <EmptyState
              compact
              title={EMPTY.topicMaterial.title}
              description={EMPTY.topicMaterial.description}
              actionLabel={EMPTY.topicMaterial.action}
              actionIcon="copy"
              onAction={() => router.push('/materials')}
            />
          </Section>

          <Section title="Note" icon="topic">
            <TextField
              label="Le tue note"
              placeholder="Scrivi qui appunti, dubbi o cose da ricordare su questo argomento…"
              value={notes}
              onChangeText={setNotes}
              onBlur={saveNotes}
              multiline
              numberOfLines={4}
              hint="Si salvano automaticamente quando esci dal campo."
            />
          </Section>

          <Section title="Quiz collegati" icon="check">
            <EmptyState
              compact
              title={EMPTY.topicQuiz.title}
              description={EMPTY.topicQuiz.description}
              actionLabel={EMPTY.topicQuiz.action}
              actionIcon="check"
              onAction={openQuiz}
            />
          </Section>

          {/* Aurey is never an icon from the set — she wears her own mark. */}
          <Section title="Conversazioni con Aurey" leading={<AureyMark size={15} />}>
            {conversations.length === 0 ? (
              <EmptyState
                compact
                title={EMPTY.topicConversations.title}
                description={EMPTY.topicConversations.description}
              />
            ) : (
              <View style={{ gap: theme.spacing.sm }}>
                {conversations.map((conversation, index) => (
                  <PressableScale
                    key={conversation.sessionId}
                    accessibilityRole="button"
                    accessibilityLabel={`Conversazione del ${formatExamDate(conversation.date)}`}
                    onPress={() =>
                      router.push({
                        pathname: '/assistant',
                        params: { scopeType: 'session', scopeId: conversation.sessionId },
                      })
                    }
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: theme.spacing.sm,
                      minHeight: 44,
                      paddingTop: index > 0 ? theme.spacing.sm : 0,
                      borderTopWidth: index > 0 ? theme.borderWidth.hairline : 0,
                      borderTopColor: theme.colors.border,
                    }}>
                    <AureyMark size={16} />
                    <Text variant="bodyMedium" style={{ flex: 1 }}>
                      Sessione del {formatExamDate(conversation.date)}
                    </Text>
                    <Icon name="chevron-right" size={16} color={theme.colors.textSubtle} />
                  </PressableScale>
                ))}
              </View>
            )}
          </Section>

          <View style={{ gap: theme.spacing.md }}>
            <Button label="Studia" icon="play" onPress={startSession} />
            <Button label="Fai il quiz" variant="secondary" icon="check" onPress={openQuiz} />
          </View>

          {/* The header's "Altre azioni" opens the same menu a long press
              opens on this argomento elsewhere in the app — same set, so
              the gesture and the button never disagree. */}
          <ContextMenuSheet
            visible={menuOpen}
            onClose={() => setMenuOpen(false)}
            title={topic.title}
            actions={[
              { icon: 'play', label: 'Studia ora', onPress: startSession },
              {
                icon: 'check',
                label: 'Fai il quiz',
                subtitle: 'È il quiz che muove la padronanza',
                onPress: openQuiz,
              },
              {
                leading: <AureyMark size={16} />,
                label: 'Chiedi ad Aurey',
                onPress: () =>
                  router.push({
                    pathname: '/assistant',
                    params: { scopeType: 'topic', scopeId: topic.id },
                  }),
              },
              ...(exam
                ? [
                    {
                      icon: 'exam' as const,
                      label: "Apri l'esame",
                      onPress: () =>
                        router.push({ pathname: '/exam/[examId]', params: { examId: exam.id } }),
                    },
                  ]
                : []),
            ]}
          />
        </>
      )}
    </ScreenScaffold>
  );
}

/**
 * A titled group on this page: the shared `SectionHeader` over a `Card`.
 * Kept as a local wrapper only because every section here has that exact
 * shape — the header itself is the app-wide component, not a second one.
 */
function Section({
  title,
  icon,
  leading,
  children,
}: {
  title: string;
  icon?: SectionHeaderProps['icon'];
  leading?: ReactNode;
  children: ReactNode;
}) {
  const theme = useTheme();

  return (
    <View style={{ gap: theme.spacing.md }}>
      <SectionHeader title={title} icon={icon} leading={leading} />
      <Card style={{ gap: theme.spacing.md }}>{children}</Card>
    </View>
  );
}
