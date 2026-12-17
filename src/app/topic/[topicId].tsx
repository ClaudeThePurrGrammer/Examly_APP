import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DetailScaffold, DETAIL_HEADER_TOP_OFFSET } from '@/components/layout/detail-scaffold';
import { AureyMark } from '@/components/ui/aurey-mark';
import { Breathe } from '@/components/ui/breathe';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ContextMenuSheet } from '@/components/ui/context-menu-sheet';
import { EmptyState } from '@/components/ui/empty-state';
import { FadeIn } from '@/components/ui/fade-in';
import { HeroHeader } from '@/components/ui/hero';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ProgressRing } from '@/components/ui/progress-ring';
import { SceneState } from '@/components/ui/scene-state';
import { SectionHeader, type SectionHeaderProps } from '@/components/ui/section-header';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { useCountUp } from '@/components/ui/use-count-up';
import { EMPTY, topicMasterySummary } from '@/constants/copy';
import { getThread } from '@/features/aurey/aurey-store';
import { useTheme } from '@/hooks/use-theme';
import { getPreferences } from '@/services/preferences.service';
import { topicStatus } from '@/services/progress.service';
import { getCourses, getExams } from '@/services/semester.service';
import { ensureSessionForTopic, getSessions } from '@/services/sessions.service';
import { findUpcomingSessionsForTopic, type TopicSessionOccurrence } from '@/services/study-plan.service';
import { ensureTopicsForExams, updateTopicNotes } from '@/services/topics.service';
import type { Course, Exam, Topic } from '@/types';
import { formatDuration, formatExamDate, toISODate } from '@/utils/date';

type AureyConversation = { sessionId: string; date: string };

const DEFAULT_SESSION_MINUTES = 25;

export default function TopicDetailScreen() {
  const { topicId } = useLocalSearchParams<{ topicId: string }>();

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
      const [exams, courses, preferences] = await Promise.all([getExams(), getCourses(), getPreferences()]);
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

  if (error) return <SceneState kind="error" onRetry={load} />;
  if (!loading && !topic) return <SceneState kind="notFound" subject="Argomento" />;

  const startSession = async () => {
    if (!topic || !exam) return;
    const today = toISODate(new Date());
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

  const saveNotes = async () => {
    if (!topic || notes === topic.notes) return;
    await updateTopicNotes(topic.id, notes);
    setTopic({ ...topic, notes });
  };

  return (
    <DetailScaffold
      overHeader={!loading && topic !== null}
      onMore={topic ? () => setMenuOpen(true) : undefined}
      onRefresh={onRefresh}>
      {loading ? (
        <LoadingSkeleton />
      ) : (
        <TopicContent
          topic={topic!}
          exam={exam}
          course={course}
          sessions={sessions}
          notes={notes}
          conversations={conversations}
          onNotesChange={setNotes}
          onNotesSave={saveNotes}
          onStudy={startSession}
          onQuiz={openQuiz}
        />
      )}

      <ContextMenuSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={topic?.title ?? ''}
        actions={
          topic
            ? [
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
              ]
            : []
        }
      />
    </DetailScaffold>
  );
}

function LoadingSkeleton() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const heroH = insets.top + DETAIL_HEADER_TOP_OFFSET + 240;
  return (
    <>
      <View
        style={{
          height: heroH,
          backgroundColor: theme.colors.border,
          borderBottomLeftRadius: theme.radius.hero,
          borderBottomRightRadius: theme.radius.hero,
          opacity: 0.5,
        }}
      />
      <View style={{ paddingHorizontal: 20, paddingTop: 22, gap: 12 }}>
        <Skeleton height={22} radius={theme.radius.md} />
        <Skeleton height={14} radius={theme.radius.md} />
      </View>
    </>
  );
}

function TopicContent({
  topic,
  exam,
  course,
  sessions,
  notes,
  conversations,
  onNotesChange,
  onNotesSave,
  onStudy,
  onQuiz,
}: {
  topic: Topic;
  exam: Exam | null;
  course: Course | null;
  sessions: TopicSessionOccurrence[];
  notes: string;
  conversations: AureyConversation[];
  onNotesChange: (v: string) => void;
  onNotesSave: () => void;
  onStudy: () => void;
  onQuiz: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const status = topicStatus(topic.mastery);
  const masteryPercent = Math.round((topic.mastery / 4) * 100);
  // Mastery climbs once on mount: 800 ms, 260 ms delay (same as exam countdown).
  const masteryDisplay = useCountUp(0, masteryPercent, 800, 260);

  // "Programmazione II · Programmazione II" is redundant — only show course
  // name when it differs from the exam name.
  const eyebrow = exam
    ? course && course.name.trim() !== exam.name.trim()
      ? `${exam.name} · ${course.name}`
      : exam.name
    : undefined;

  return (
    <>
      <FadeIn duration={640}>
        <HeroHeader
          style={{
            paddingTop: insets.top + DETAIL_HEADER_TOP_OFFSET,
            paddingHorizontal: 24,
            paddingBottom: 26,
            gap: 16,
          }}>
          {eyebrow ? (
            <Text style={{ ...theme.typeV2.eyebrow, color: theme.hero.onMuted }}>{eyebrow}</Text>
          ) : null}

          <Text style={{ ...theme.typeV2.pageTitle, color: theme.hero.on }}>{topic.title}</Text>

          {/* Ring + mastery status */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
            <ProgressRing
              value={topic.mastery / 4}
              size={96}
              strokeWidth={7}
              tone="onHero"
              durationMs={800}
              delayMs={260}
              label={
                <Text
                  style={{
                    ...theme.typeV2.metric,
                    color: theme.hero.on,
                    fontVariant: ['tabular-nums'],
                  }}>
                  {masteryDisplay}%
                </Text>
              }
            />
            <View style={{ flex: 1, gap: 6 }}>
              {/* "Attenzione" gets the warm breathing pill, the other two a plain white pill. */}
              <View style={{ flexDirection: 'row' }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    height: 24,
                    paddingHorizontal: 10,
                    borderRadius: theme.radius.pill,
                    backgroundColor: theme.hero.button,
                    gap: 5,
                  }}>
                  {status.status === 'attenzione' ? (
                    <Breathe
                      min={0.35}
                      style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: theme.colors.warm }}
                    />
                  ) : null}
                  <Text
                    style={{
                      fontFamily: theme.fontFamily.semibold,
                      fontSize: 12,
                      lineHeight: 16,
                      color: status.status === 'attenzione' ? theme.colors.warm : theme.colors.accent,
                    }}>
                    {status.label}
                  </Text>
                </View>
              </View>
              <Text
                style={{
                  fontFamily: theme.fontFamily.regular,
                  fontSize: 13,
                  lineHeight: 18,
                  color: theme.hero.onMuted,
                }}>
                {topicMasterySummary(masteryPercent)}
              </Text>
            </View>
          </View>

          {/* CTAs */}
          <View style={{ gap: 10 }}>
            <Button variant="onHero" label="Studia" icon="play" onPress={onStudy} />
            <Button variant="onHeroGhost" label="Fai il quiz" icon="check" onPress={onQuiz} />
          </View>
        </HeroHeader>
      </FadeIn>

      <View style={{ paddingHorizontal: 20, gap: 22 }}>
        <FadeIn delay={60}>
          <Section title="Sessioni di studio" icon="plan">
            {sessions.length === 0 ? (
              <EmptyState
                compact
                title={EMPTY.topicSessions.title}
                description={EMPTY.topicSessions.description}
                actionLabel={EMPTY.topicSessions.action}
                actionIcon="play"
                onAction={onStudy}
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
        </FadeIn>

        {/* Quiz and material share a single card per ARCHITETTURA Ondata 2. */}
        <FadeIn delay={120}>
          <View style={{ gap: theme.spacing.md }}>
            <SectionHeader title="Quiz e materiale" icon="check" />
            <Card style={{ gap: theme.spacing.md }}>
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="Fai il quiz"
                onPress={onQuiz}
                style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 44 }}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: theme.radius.pill,
                    backgroundColor: theme.colors.accentMuted,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Icon name="check" size={18} color={theme.colors.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyMedium">Fai il quiz</Text>
                  <Text variant="caption" tone="muted">
                    È il quiz che muove la padronanza
                  </Text>
                </View>
                <Icon name="chevron-right" size={16} color={theme.colors.textSubtle} />
              </PressableScale>

              <View style={{ height: theme.borderWidth.hairline, backgroundColor: theme.colors.border }} />

              <EmptyState
                compact
                title={EMPTY.topicMaterial.title}
                description={EMPTY.topicMaterial.description}
                actionLabel={EMPTY.topicMaterial.action}
                actionIcon="copy"
                onAction={() =>
                  router.push({ pathname: '/materials', params: { examId: topic.examId, topicId: topic.id } })
                }
              />
            </Card>
          </View>
        </FadeIn>

        <FadeIn delay={160}>
          <Section title="Note" icon="topic">
            <TextField
              label="Le tue note"
              placeholder="Scrivi qui appunti, dubbi o cose da ricordare su questo argomento…"
              value={notes}
              onChangeText={onNotesChange}
              onBlur={onNotesSave}
              multiline
              numberOfLines={4}
              hint="Si salvano automaticamente quando esci dal campo."
            />
          </Section>
        </FadeIn>

        <FadeIn delay={200}>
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
        </FadeIn>
      </View>
    </>
  );
}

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
