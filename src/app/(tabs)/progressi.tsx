import { useBottomTabBarHeight } from 'expo-router/tabs';
import { router } from 'expo-router';
import { useState } from 'react';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenScaffold } from '@/components/layout/screen-scaffold';
import { FadeIn } from '@/components/ui/fade-in';
import { SceneState } from '@/components/ui/scene-state';
import { TabEmptyState } from '@/components/ui/tab-empty-state';
import { EMPTY } from '@/constants/copy';
import { ProgressExams } from '@/features/progress/progress-exams';
import { ProgressHero } from '@/features/progress/progress-hero';
import { ProgressSkeleton } from '@/features/progress/progress-skeleton';
import { ProgressTopics } from '@/features/progress/progress-topics';
import {
  countByStatus,
  eyebrowLabel,
  toggleStatus,
  type TopicFilter,
} from '@/features/progress/progress-logic';
import { useProgressData } from '@/features/progress/use-progress-data';
import { useTheme } from '@/hooks/use-theme';
import type { TopicStatus } from '@/services/progress.service';

/** Space under the centred scenes (error, empty): tab bar + Aurey's orb, 140 on the boards. */
const SCENE_BOTTOM_INSET = 140;
/**
 * Gap between the page's blocks on the Progressi board. It is 18, not the 14 of
 * `spacing.section` (Home, Esami), and no token holds it.
 */
const SECTION_GAP = 18;

/** The bars glyph of the board's empty circle: the tab icon without its arc. */
function ProgressGlyph() {
  const theme = useTheme();
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3.5 20.5H20.5 M6.5 20.5V15.5M12 20.5V11.5M17.5 20.5V7"
        stroke={theme.colors.textMuted}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export default function ProgressiScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const data = useProgressData();
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<TopicFilter>({ examId: null, status: null });
  // Counts every filter change: the topic list keys its entrance and collapses on it.
  const [filterRev, setFilterRev] = useState(0);

  const onRefresh = async () => {
    setRefreshing(true);
    await data.reload();
    setRefreshing(false);
  };

  const applyFilter = (next: TopicFilter) => {
    setFilter(next);
    setFilterRev((rev) => rev + 1);
  };

  // The failure takes the whole screen (green scene, title kept, no back). If a
  // refocus reload fails with data already on screen, the list stays instead.
  if (data.error && !data.loading && data.examCount === 0) {
    return (
      <SceneState
        kind="error"
        onRetry={data.reload}
        title="Progressi"
        hideBack
        bottomInset={SCENE_BOTTOM_INSET}
      />
    );
  }

  const isEmpty = !data.loading && data.empty;
  // A chip for a deleted exam, or hidden because only one is left, must not keep filtering.
  const examFilterValid =
    filter.examId !== null &&
    data.examEntries.length > 1 &&
    data.examEntries.some((entry) => entry.exam.id === filter.examId);
  const activeFilter: TopicFilter = { examId: examFilterValid ? filter.examId : null, status: filter.status };
  const counts = countByStatus(data.topicEntries.map((entry) => entry.topic));

  return (
    <ScreenScaffold
      eyebrow={data.loading ? undefined : isEmpty ? '0 esami' : eyebrowLabel(data.examCount, data.topicCount)}
      title="Progressi"
      titleStyle={theme.typeV2.pageTitle}
      bottomInset={tabBarHeight}
      onRefresh={onRefresh}
      refreshing={refreshing}
      // The board's column: 9 pt under the status bar, 18 between blocks. The
      // empty scene centres itself in what is left, 140 pt above the bottom.
      contentContainerStyle={{
        paddingTop: insets.top + 9,
        gap: SECTION_GAP,
        ...(isEmpty ? { flexGrow: 1, paddingBottom: SCENE_BOTTOM_INSET } : null),
      }}>
      {data.loading ? (
        <ProgressSkeleton />
      ) : isEmpty ? (
        <TabEmptyState
          icon={<ProgressGlyph />}
          title={EMPTY.progress.title}
          description={EMPTY.progress.description}
          actionLabel={EMPTY.progress.action}
          onAction={() => router.push('/add/exam')}
        />
      ) : (
        <>
          {/* Siblings with 0 / 60 / 120 ms, never nested (CLAUDE.md). The third
              block's own entrance lives inside ProgressTopics. */}
          <FadeIn>
            <ProgressHero
              overallCompletion={data.overallCompletion}
              upcomingExamCount={data.upcomingExamCount}
              counts={counts}
              activeStatus={filter.status}
              onPickStatus={(status: TopicStatus) =>
                applyFilter({ ...activeFilter, status: toggleStatus(filter.status, status) })
              }
            />
          </FadeIn>

          <FadeIn delay={60}>
            <ProgressExams entries={data.examEntries} />
          </FadeIn>

          <ProgressTopics
            entries={data.topicEntries}
            exams={data.examEntries}
            filter={activeFilter}
            filterRev={filterRev}
            onPickExam={(examId) => applyFilter({ ...activeFilter, examId })}
          />
        </>
      )}
    </ScreenScaffold>
  );
}
