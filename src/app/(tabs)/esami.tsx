import { useBottomTabBarHeight } from 'expo-router/tabs';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { ScreenScaffold } from '@/components/layout/screen-scaffold';
import { AureyMark } from '@/components/ui/aurey-mark';
import { Card } from '@/components/ui/card';
import { ContextMenuSheet } from '@/components/ui/context-menu-sheet';
import { FadeIn } from '@/components/ui/fade-in';
import { IconButton } from '@/components/ui/icon-button';
import { SceneState } from '@/components/ui/scene-state';
import { Skeleton, SkeletonList } from '@/components/ui/skeleton';
import { TabEmptyState } from '@/components/ui/tab-empty-state';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { EMPTY } from '@/constants/copy';
import { ExamListRow } from '@/features/exams/exam-list-row';
import { computeExamPace, type ExamPace } from '@/features/exams/exam-pace';
import { NextExamCard } from '@/features/exams/next-exam-card';
import { startTopicSession } from '@/features/exams/start-topic-session';
import { useExamsData } from '@/features/exams/use-exams-data';
import { useTheme } from '@/hooks/use-theme';
import { computeExamProgress } from '@/services/progress.service';
import { sortByPriority } from '@/services/topics.service';
import type { Exam, Topic } from '@/types';
import { formatExamDate } from '@/utils/date';

type ExamRow = {
  exam: Exam;
  daysLeft: number;
  completion: number;
  pace: ExamPace;
  /** Weakest-first, the same ordering the exam page and the plan use. */
  focusTopic: Topic | null;
  /** No programme and no material yet, and the exam is still ahead. */
  missing: boolean;
};

/** "l'8 novembre", "l'11 marzo", "il 24 ottobre". */
function withArticle(dateLabel: string): string {
  return /^(8|11) /.test(dateLabel) ? `l'${dateLabel}` : `il ${dateLabel}`;
}

/** "3 esami · l'ultimo l'8 novembre", "1 esame · il 10 ottobre". */
function listSubtitle(upcoming: ExamRow[]): string | undefined {
  if (upcoming.length === 0) return undefined;
  const last = withArticle(formatExamDate(upcoming[upcoming.length - 1].exam.date));
  return upcoming.length === 1 ? `1 esame · ${last}` : `${upcoming.length} esami · l'ultimo ${last}`;
}

/** Space under the centred scenes (error, empty): tab bar + Aurey's orb, 140 on the boards. */
const SCENE_BOTTOM_INSET = 140;
/**
 * Height of the real green card, so the page does not jump when it fills in:
 * 18 + 14 (label) + 18 + 76 (ring) + 18 + 52 (button) + 18 = 214. Computed from
 * the styles, not measured on a device.
 */
const HERO_SKELETON_HEIGHT = 214;
/** The exam glyph of the board's empty circle: the tab icon without its check mark. */
function ExamGlyph() {
  const theme = useTheme();
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 3H14.5L18.5 7V21H6Z M14.5 3V7H18.5 M9 10.5H15.5M9 13.5H13"
        stroke={theme.colors.textMuted}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function EsamiScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const tabBarHeight = useBottomTabBarHeight();
  const { loading, error, exams, topics, missingMaterial, reload } = useExamsData();
  const [refreshing, setRefreshing] = useState(false);
  const [menuRow, setMenuRow] = useState<ExamRow | null>(null);

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const rows: ExamRow[] = exams
    .map((exam) => {
      const progress = computeExamProgress(exam, topics);
      return {
        exam,
        daysLeft: progress.daysLeft,
        completion: progress.completion,
        pace: computeExamPace(exam, topics),
        focusTopic: sortByPriority(topics.filter((topic) => topic.examId === exam.id))[0] ?? null,
        missing: progress.daysLeft >= 0 && missingMaterial.has(exam.id),
      };
    })
    .sort((a, b) => a.exam.date.localeCompare(b.exam.date));

  const upcoming = rows.filter((row) => row.daysLeft >= 0);
  const past = rows.filter((row) => row.daysLeft < 0).reverse();
  const [next, ...later] = upcoming;

  const layout = reducedMotion
    ? undefined
    : LinearTransition.springify()
        .damping(theme.motion.spring.smooth.damping)
        .stiffness(theme.motion.spring.smooth.stiffness)
        .mass(theme.motion.spring.smooth.mass);

  // Tap goes straight to the exam page: the old preview sheet only repeated
  // the numbers already on the card, one tap away from the real thing.
  const openExam = (exam: Exam) => router.push({ pathname: '/exam/[examId]', params: { examId: exam.id } });

  const renderGroup = (title: string, group: ExamRow[], delay: number, withPace: boolean) =>
    group.length === 0 ? null : (
      <FadeIn delay={delay} layout={layout}>
        <View style={{ gap: theme.spacing.sm }}>
          <Text
            style={{
              ...theme.typeV2.sectionLabel,
              color: theme.colors.textSubtle,
              textTransform: 'uppercase',
            }}>
            {title}
          </Text>
          <Card v2 padded={false} style={{ overflow: 'hidden' }}>
            {group.map((row, index) => (
              <ExamListRow
                key={row.exam.id}
                name={row.exam.name}
                date={row.exam.date}
                daysLeft={row.daysLeft}
                completion={row.completion}
                paceLine={withPace ? row.pace.line : undefined}
                behind={withPace && !row.missing && row.pace.behind}
                missing={row.missing}
                showDivider={index > 0}
                barDelay={420 + 60 * index}
                onPress={() => openExam(row.exam)}
                onMore={() => setMenuRow(row)}
              />
            ))}
          </Card>
        </View>
      </FadeIn>
    );

  const menuExam = menuRow?.exam ?? null;

  // The failure takes the whole screen (green scene, title kept, no back),
  // so it is returned here and never rendered inside the scaffold's scroll.
  // Keep the list on screen if a refocus reload fails with data already loaded.
  if (error && !loading && exams.length === 0) {
    return (
      <SceneState kind="error" onRetry={reload} title="Esami" hideBack bottomInset={SCENE_BOTTOM_INSET} />
    );
  }

  const isEmpty = !loading && rows.length === 0;

  return (
    <ScreenScaffold
      eyebrow={loading ? undefined : isEmpty ? '0 esami' : listSubtitle(upcoming)}
      title="Esami"
      titleStyle={theme.typeV2.pageTitle}
      bottomInset={tabBarHeight}
      onRefresh={onRefresh}
      refreshing={refreshing}
      // The board's column: 9 pt under the status bar, 14 between blocks. The
      // empty scene centres itself in what is left, 140 pt above the bottom.
      contentContainerStyle={{
        paddingTop: insets.top + 9,
        gap: theme.spacing.section,
        ...(isEmpty ? { flexGrow: 1, paddingBottom: SCENE_BOTTOM_INSET } : null),
      }}
      headerActions={
        isEmpty ? undefined : (
          // 4 pt: centres the 44 pt-high button on the 52 pt eyebrow + title block.
          <View style={{ marginTop: 4 }}>
            <IconButton
              icon="plus"
              label="Aggiungi esame"
              size={20}
              diameter={44}
              strokeWidth={1.9}
              onPress={() => router.push('/add/exam')}
            />
          </View>
        )
      }>
      {loading ? (
        <>
          <Skeleton height={HERO_SKELETON_HEIGHT} radius={theme.radius.card} tone="subtle" />
          <SkeletonList rows={2} />
        </>
      ) : isEmpty ? (
        <TabEmptyState
          icon={<ExamGlyph />}
          title={EMPTY.exams.title}
          description={EMPTY.exams.description}
          actionLabel={EMPTY.exams.action}
          onAction={() => router.push('/add/exam')}
        />
      ) : (
        <>
          {next ? (
            <FadeIn layout={layout}>
              <NextExamCard
                exam={next.exam}
                daysLeft={next.daysLeft}
                completion={next.completion}
                pace={next.pace}
                focusTopic={next.focusTopic}
                onOpen={() => openExam(next.exam)}
                onLongPress={() => setMenuRow(next)}
                onStudy={(topic) => startTopicSession(next.exam, topic)}
                onAddTopic={() => router.push({ pathname: '/add/topic', params: { examId: next.exam.id } })}
                missingMaterial={next.missing}
                onAddMaterial={() => router.push({ pathname: '/program', params: { examId: next.exam.id } })}
              />
            </FadeIn>
          ) : null}
          {renderGroup('Dopo', later, 60, true)}
          {renderGroup('Passati', past, 120, false)}
        </>
      )}

      <ContextMenuSheet
        visible={menuRow !== null}
        onClose={() => setMenuRow(null)}
        title={menuExam?.name ?? ''}
        actions={
          menuExam
            ? [
                {
                  icon: 'exam',
                  label: 'Apri',
                  onPress: () => router.push({ pathname: '/exam/[examId]', params: { examId: menuExam.id } }),
                },
                menuRow?.missing
                  ? {
                      icon: 'plan' as const,
                      label: 'Carica il programma',
                      subtitle: 'Prima serve per costruire il piano',
                      onPress: () => router.push({ pathname: '/program', params: { examId: menuExam.id } }),
                    }
                  : {
                      icon: 'plan' as const,
                      label: 'Costruisci piano',
                      onPress: () => router.push({ pathname: '/planner', params: { examId: menuExam.id } }),
                    },
                {
                  icon: 'topic',
                  label: 'Aggiungi argomento',
                  onPress: () => router.push({ pathname: '/add/topic', params: { examId: menuExam.id } }),
                },
                {
                  leading: <AureyMark size={16} />,
                  label: 'Chiedi ad Aurey',
                  onPress: () =>
                    router.push({
                      pathname: '/assistant',
                      params: { scopeType: 'exam', scopeId: menuExam.id },
                    }),
                },
              ]
            : []
        }
      />
    </ScreenScaffold>
  );
}
