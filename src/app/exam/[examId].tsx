import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import type Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DetailScaffold, DETAIL_HEADER_TOP_OFFSET } from '@/components/layout/detail-scaffold';
import { AureyMark } from '@/components/ui/aurey-mark';
import { Breathe } from '@/components/ui/breathe';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmSheet } from '@/components/ui/confirm-sheet';
import { ContextMenuSheet } from '@/components/ui/context-menu-sheet';
import { EmptyState } from '@/components/ui/empty-state';
import { FadeIn } from '@/components/ui/fade-in';
import { HeroHeader } from '@/components/ui/hero';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ProgressRing } from '@/components/ui/progress-ring';
import { SceneState } from '@/components/ui/scene-state';
import { Skeleton } from '@/components/ui/skeleton';
import { TactileButton } from '@/components/ui/tactile';
import { Text } from '@/components/ui/text';
import { useCountUp } from '@/components/ui/use-count-up';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { EMPTY, preparationSummary } from '@/constants/copy';
import { computeExamPace } from '@/features/exams/exam-pace';
import { examNeedsMaterial } from '@/features/exams/exam-setup';
import { StudyPath } from '@/features/exams/study-path';
import { startTopicSession } from '@/features/exams/start-topic-session';
import { TopicPreviewSheet } from '@/features/exams/topic-preview-sheet';
import { useTheme } from '@/hooks/use-theme';
import { getMaterialsForExam } from '@/services/materials.service';
import { getProgram } from '@/services/program.service';
import { computeExamProgress } from '@/services/progress.service';
import { getCourses, getExams } from '@/services/semester.service';
import { ensureTopicsForExams } from '@/services/topics.service';
import type { Course, Exam, Topic } from '@/types';
import { daysUntil, formatExamDate, formatFullDate, fromISODate } from '@/utils/date';

export default function ExamDetailScreen() {
  const { examId } = useLocalSearchParams<{ examId: string }>();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const scrollRef = useRef<Animated.ScrollView>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [exam, setExam] = useState<Exam | null>(null);
  const [course, setCourse] = useState<Course | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [preview, setPreview] = useState<Topic | null>(null);
  // Bottom of the green header, measured by the content: past it the buttons get a bar behind them.
  const [headerBottom, setHeaderBottom] = useState<number | undefined>(undefined);
  const [menuTopic, setMenuTopic] = useState<Topic | null>(null);
  // Nothing loaded yet (no material, only the generic stand-in topics): Aurey cannot order them.
  const [needsMaterial, setNeedsMaterial] = useState(false);
  // A programme is saved but did not become topics (the analysis failed, or the student left the review).
  const [hasProgram, setHasProgram] = useState(false);
  const [askUpload, setAskUpload] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [exams, courses] = await Promise.all([getExams(), getCourses()]);
      const foundExam = exams.find((candidate) => candidate.id === examId) ?? null;
      const allTopics = await ensureTopicsForExams(exams);

      setExam(foundExam);
      setCourse(foundExam ? (courses.find((c) => c.id === foundExam.courseId) ?? null) : null);
      setTopics(foundExam ? allTopics.filter((topic) => topic.examId === foundExam.id) : []);
      if (foundExam) {
        const [program, materials] = await Promise.all([
          getProgram(foundExam.id).catch(() => undefined),
          getMaterialsForExam(foundExam.id).catch(() => []),
        ]);
        const examTopics = allTopics.filter((topic) => topic.examId === foundExam.id);
        setHasProgram(Boolean(program));
        // An exam already taken has nothing left to prepare: it is never asked for a source.
        setNeedsMaterial(
          daysUntil(foundExam.date) >= 0 &&
            examNeedsMaterial({ materialCount: materials.length, topics: examTopics }),
        );
      }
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

  // The scaffold owns the pull-to-refresh spinner; the page only reloads its data.
  const onRefresh = async () => {
    await load();
  };

  if (error) return <SceneState kind="error" onRetry={load} />;
  if (!loading && !exam) return <SceneState kind="notFound" subject="Esame" />;

  return (
    <DetailScaffold
      overHeader={!loading && exam !== null}
      onRefresh={onRefresh}
      scrollRef={scrollRef}
      solidBarAfter={loading ? undefined : headerBottom}>
      {loading ? (
        <LoadingSkeleton insetTop={insets.top + DETAIL_HEADER_TOP_OFFSET} />
      ) : (
        <ExamContent
          exam={exam!}
          course={course}
          topics={topics}
          insetTop={insets.top + DETAIL_HEADER_TOP_OFFSET}
          needsMaterial={needsMaterial}
          hasProgram={hasProgram}
          onPreview={(topic) => (needsMaterial ? setAskUpload(true) : setPreview(topic))}
          onTopicMenu={setMenuTopic}
          onGuide={() => setGuideOpen(true)}
          onHeaderBottom={setHeaderBottom}
          onScrollTo={(y) =>
            scrollRef.current?.scrollTo({ y: Math.max(0, y - 140), animated: !reducedMotion })
          }
        />
      )}

      <TopicPreviewSheet
        topic={preview}
        subtitle={exam?.name ?? ''}
        onClose={() => setPreview(null)}
        onStudy={(topic) => (exam ? startTopicSession(exam, topic) : undefined)}
      />

      <ConfirmSheet
        visible={askUpload}
        onClose={() => setAskUpload(false)}
        title="Prima carica il materiale"
        description="Aurey ha bisogno del programma o dei tuoi appunti per decidere il percorso: quali argomenti, in che ordine e quante ore. Questi sono solo segnaposto."
        confirmLabel="Carica il programma"
        cancelLabel="Più tardi"
        onConfirm={() => exam && router.push({ pathname: '/program', params: { examId: exam.id } })}
      />

      <ContextMenuSheet
        visible={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="Programma e materiale"
        actions={
          exam
            ? [
                {
                  icon: 'plan',
                  label: 'Programma del corso',
                  subtitle: 'Gli argomenti e le ore di ognuno',
                  onPress: () => router.push({ pathname: '/program', params: { examId: exam.id } }),
                },
                {
                  icon: 'book',
                  label: 'Materiale di studio',
                  subtitle: 'Appunti, dispense, foto e link',
                  onPress: () => router.push({ pathname: '/materials', params: { examId: exam.id } }),
                },
              ]
            : []
        }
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
                    router.push({ pathname: '/topic/[topicId]', params: { topicId: menuTopic.id } }),
                },
                {
                  icon: 'play',
                  label: 'Studia ora',
                  onPress: () => (exam ? startTopicSession(exam, menuTopic) : undefined),
                },
                {
                  icon: 'check',
                  label: 'Fai il quiz',
                  subtitle: 'È il quiz che muove la padronanza',
                  onPress: () =>
                    router.push({ pathname: '/quiz/[topicId]', params: { topicId: menuTopic.id } }),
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
    </DetailScaffold>
  );
}

function LoadingSkeleton({ insetTop }: { insetTop: number }) {
  const theme = useTheme();
  // Hero block: no top radius (meets the status bar), hero bottom radius.
  const heroH = insetTop + 260;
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
        <Skeleton height={14} width="70%" radius={theme.radius.md} />
      </View>
    </>
  );
}

function ExamContent({
  exam,
  course,
  topics,
  insetTop,
  needsMaterial,
  hasProgram,
  onPreview,
  onTopicMenu,
  onGuide,
  onHeaderBottom,
  onScrollTo,
}: {
  exam: Exam;
  course: Course | null;
  topics: Topic[];
  insetTop: number;
  needsMaterial: boolean;
  hasProgram: boolean;
  onPreview: (topic: Topic) => void;
  onTopicMenu: (topic: Topic) => void;
  onGuide: () => void;
  /** Where the green header ends (the top of the topics section), for the scaffold's bar. */
  onHeaderBottom: (y: number) => void;
  /** Scrolls the page so that `y`, measured from the top of the content, is near the top of the screen. */
  onScrollTo: (y: number) => void;
}) {
  const theme = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  // Where the current node sits, measured section by section so the page can scroll to it.
  const [sectionTop, setSectionTop] = useState(0);
  const [pathTop, setPathTop] = useState(0);
  const [currentTop, setCurrentTop] = useState<number | null>(null);
  const progress = computeExamProgress(exam, topics);
  const percent = Math.round(progress.completion * 100);
  const pace = computeExamPace(exam, topics);
  const examDate = fromISODate(exam.date);
  const subtitle = course && course.name.trim() !== exam.name.trim() ? course.name : undefined;

  // Days counter climbs once, 260 ms after the header appears (800 ms, cubic out).
  const daysDisplay = useCountUp(0, progress.daysLeft, 800, 260);

  const currentY = currentTop === null ? null : sectionTop + pathTop + currentTop;
  // Only worth offering when the current node starts below the first screenful.
  const currentFar = currentY !== null && currentY > windowHeight;

  return (
    <>
      <FadeIn duration={640}>
        <HeroHeader
          style={{
            paddingTop: insetTop,
            paddingHorizontal: 24,
            paddingBottom: 26,
            gap: 16,
          }}>
          {subtitle ? (
            <Text style={{ ...theme.typeV2.eyebrow, color: theme.hero.onMuted }}>{subtitle}</Text>
          ) : null}

          <Text style={{ ...theme.typeV2.pageTitle, color: theme.hero.on }}>{exam.name}</Text>

          {/* Ring + days countdown + pace pill + date */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
            <ProgressRing
              value={progress.completion}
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
                  {percent}%
                </Text>
              }
            />
            <View style={{ flex: 1, gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
                <Text
                  style={{
                    ...theme.typeV2.heroDays,
                    color: theme.hero.on,
                    fontVariant: ['tabular-nums'],
                  }}>
                  {daysDisplay}
                </Text>
                <Text
                  style={{
                    fontFamily: theme.fontFamily.medium,
                    fontSize: 16,
                    lineHeight: 20,
                    color: theme.hero.onSoft,
                    paddingBottom: 4,
                  }}>
                  {progress.daysLeft === 1 ? 'giorno' : 'giorni'}
                </Text>
              </View>
              {pace.behind ? (
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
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
                    <Breathe
                      min={0.35}
                      style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: theme.colors.warm }}
                    />
                    <Text
                      style={{
                        fontFamily: theme.fontFamily.semibold,
                        fontSize: 12,
                        lineHeight: 16,
                        color: theme.colors.warm,
                      }}>
                      In ritardo
                    </Text>
                  </View>
                </View>
              ) : null}
              <Text style={{ ...theme.typeV2.eyebrow, color: theme.hero.onMuted }}>
                {progress.daysLeft > 1 ? 'all’esame · ' : ''}
                {examDate ? formatFullDate(examDate).toLowerCase() : exam.date}
              </Text>
            </View>
          </View>

          {/* Divider + preparation summary */}
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: theme.hero.divider,
              paddingTop: 14,
            }}>
            <Text
              style={{
                fontFamily: theme.fontFamily.medium,
                fontSize: 14,
                lineHeight: 20,
                color: theme.hero.onMuted,
              }}>
              {preparationSummary(percent, progress.daysLeft)}
            </Text>
          </View>

          {/* A plan built on stand-in topics would plan nothing: the programme comes first. */}
          <Button
            variant="onHero"
            label={needsMaterial ? 'Carica il programma' : 'Costruisci piano di studio'}
            icon="plan"
            onPress={() =>
              needsMaterial
                ? router.push({ pathname: '/program', params: { examId: exam.id } })
                : router.push({ pathname: '/planner', params: { examId: exam.id } })
            }
          />
        </HeroHeader>
      </FadeIn>

      {/* Topics */}
      <View
        onLayout={(event) => {
          setSectionTop(event.nativeEvent.layout.y);
          onHeaderBottom(event.nativeEvent.layout.y);
        }}
        style={{ gap: theme.spacing.sm, paddingHorizontal: 20 }}>
        <FadeIn delay={60}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text
              style={{
                ...theme.typeV2.sectionLabel,
                color: theme.colors.textMuted,
                textTransform: 'uppercase',
              }}>
              Il tuo percorso
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {currentFar && currentY !== null ? (
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel="Vai al tuo punto nel percorso"
                  onPress={() => onScrollTo(currentY)}
                  style={{ paddingVertical: 4, paddingHorizontal: 8 }}>
                  <Text style={{ ...theme.typeV2.eyebrow, color: theme.colors.accent }}>
                    Vai al tuo punto
                  </Text>
                </PressableScale>
              ) : null}
              {topics.length > 0 ? (
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel="Aggiungi argomento"
                  onPress={() => router.push({ pathname: '/add/topic', params: { examId: exam.id } })}
                  style={{ paddingVertical: 4, paddingHorizontal: 8 }}>
                  <Text style={{ ...theme.typeV2.eyebrow, color: theme.colors.accent }}>Aggiungi</Text>
                </PressableScale>
              ) : null}
            </View>
          </View>
        </FadeIn>

        {needsMaterial ? (
          <FadeIn delay={100}>
            <Card v2 style={{ paddingVertical: 16, paddingHorizontal: 18, gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <AureyMark size={24} decorative />
                <Text style={{ ...theme.typeV2.cardHeading, color: theme.colors.text, flex: 1 }}>
                  {hasProgram
                    ? 'Il programma c’è, mancano gli argomenti'
                    : 'Prima di iniziare, carica il materiale'}
                </Text>
              </View>
              <Text style={{ ...theme.typeV2.bodySmall, color: theme.colors.textMuted }}>
                {hasProgram
                  ? 'Ho salvato il programma ma non ne ho ricavato gli argomenti. Riprova: finché non li hai, i passi qui sotto sono segnaposto.'
                  : 'Con il programma o i tuoi appunti Aurey costruisce il percorso: argomenti, ordine e ore. Finché non li carichi, i passi qui sotto sono segnaposto.'}
              </Text>
              <TactileButton
                label={hasProgram ? 'Ricava gli argomenti' : 'Carica il programma'}
                icon="plan"
                onPress={() => router.push({ pathname: '/program', params: { examId: exam.id } })}
              />
              <TactileButton
                tone="tile"
                label="Carica appunti o dispense"
                icon="book"
                onPress={() => router.push({ pathname: '/materials', params: { examId: exam.id } })}
              />
            </Card>
          </FadeIn>
        ) : null}

        {topics.length === 0 ? (
          <EmptyState
            compact
            title={EMPTY.examTopics.title}
            description={EMPTY.examTopics.description}
            actionLabel={EMPTY.examTopics.action}
            actionIcon="plus"
            onAction={() => router.push({ pathname: '/add/topic', params: { examId: exam.id } })}
          />
        ) : (
          <View onLayout={(event) => setPathTop(event.nativeEvent.layout.y)}>
            <StudyPath
              topics={topics}
              placeholder={needsMaterial}
              onOpen={onPreview}
              onMenu={onTopicMenu}
              onGuide={onGuide}
              finishLabel={`Esame · ${formatExamDate(exam.date)}`}
              onCurrentLayout={setCurrentTop}
            />
          </View>
        )}
      </View>
    </>
  );
}
