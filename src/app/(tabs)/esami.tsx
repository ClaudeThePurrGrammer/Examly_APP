import { useBottomTabBarHeight } from 'expo-router/tabs';
import { router } from 'expo-router';
import { useState } from 'react';
import { LinearTransition } from 'react-native-reanimated';

import { ScreenScaffold } from '@/components/layout/screen-scaffold';
import { AureyMark } from '@/components/ui/aurey-mark';
import { ContextMenuSheet } from '@/components/ui/context-menu-sheet';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { ExamCard } from '@/components/ui/exam-card';
import { FadeIn } from '@/components/ui/fade-in';
import { IconButton } from '@/components/ui/icon-button';
import { SkeletonList } from '@/components/ui/skeleton';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { EMPTY } from '@/constants/copy';
import { ExamPreviewSheet } from '@/features/exams/exam-preview-sheet';
import { useExamsData } from '@/features/exams/use-exams-data';
import { useTheme } from '@/hooks/use-theme';
import { computeExamProgress } from '@/services/progress.service';
import type { Exam } from '@/types';

type ExamRow = {
  exam: Exam;
  courseName: string;
  daysLeft: number;
  completion: number;
  topicsRemaining: number;
};

export default function EsamiScreen() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const tabBarHeight = useBottomTabBarHeight();
  const { loading, error, exams, courses, topics, reload } = useExamsData();
  const [refreshing, setRefreshing] = useState(false);
  const [preview, setPreview] = useState<ExamRow | null>(null);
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
        courseName: courses.find((course) => course.id === exam.courseId)?.name ?? '',
        daysLeft: progress.daysLeft,
        completion: progress.completion,
        topicsRemaining: topics.filter((topic) => topic.examId === exam.id && topic.mastery < 4)
          .length,
      };
    })
    .sort((a, b) => a.exam.date.localeCompare(b.exam.date));

  const menuExam = menuRow?.exam ?? null;

  return (
    <ScreenScaffold
      title="Esami"
      bottomInset={tabBarHeight}
      onRefresh={onRefresh}
      refreshing={refreshing}
      headerActions={
        <IconButton icon="plus" label="Aggiungi esame" onPress={() => router.push('/add/exam')} />
      }>
      {loading ? (
        <SkeletonList rows={3} />
      ) : error ? (
        <ErrorState onRetry={reload} />
      ) : rows.length === 0 ? (
        <EmptyState
          title={EMPTY.exams.title}
          description={EMPTY.exams.description}
          actionLabel={EMPTY.exams.action}
          onAction={() => router.push('/add/exam')}
        />
      ) : (
        rows.map((row, index) => (
          <FadeIn
            key={row.exam.id}
            delay={Math.min(index * 40, 240)}
            layout={
              reducedMotion
                ? undefined
                : LinearTransition.springify()
                    .damping(theme.motion.spring.smooth.damping)
                    .stiffness(theme.motion.spring.smooth.stiffness)
                    .mass(theme.motion.spring.smooth.mass)
            }>
            <ExamCard
              examName={row.exam.name}
              courseName={row.courseName}
              date={row.exam.date}
              daysLeft={row.daysLeft}
              completion={row.completion}
              topicsRemaining={row.topicsRemaining}
              // Tap gives a look without leaving the list; the full page is
              // one more tap from inside the preview.
              onPress={() => setPreview(row)}
              onLongPress={() => setMenuRow(row)}
            />
          </FadeIn>
        ))
      )}

      <ExamPreviewSheet
        exam={preview?.exam ?? null}
        courseName={preview?.courseName ?? ''}
        daysLeft={preview?.daysLeft ?? 0}
        completion={preview?.completion ?? 0}
        topicsRemaining={preview?.topicsRemaining ?? 0}
        onClose={() => setPreview(null)}
      />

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
                  onPress: () =>
                    router.push({ pathname: '/exam/[examId]', params: { examId: menuExam.id } }),
                },
                {
                  icon: 'plan',
                  label: 'Costruisci piano',
                  onPress: () =>
                    router.push({ pathname: '/planner', params: { examId: menuExam.id } }),
                },
                {
                  icon: 'topic',
                  label: 'Aggiungi argomento',
                  onPress: () =>
                    router.push({ pathname: '/add/topic', params: { examId: menuExam.id } }),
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
