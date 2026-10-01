import { useBottomTabBarHeight } from 'expo-router/tabs';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FadeIn } from '@/components/ui/fade-in';
import { Icon, type IconName } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { ListRow } from '@/components/ui/list-row';
import { ListSection } from '@/components/ui/list-section';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { EMPTY, greetingWithName, openingLine } from '@/constants/copy';
import { useAureyScrollReporter } from '@/features/aurey/aurey-presence';
import { HomeAddMenu } from '@/features/home/home-add-menu';
import { useHomeData } from '@/features/home/use-home-data';
import { useOpeningMoment } from '@/features/home/use-opening-moment';
import { useTodayPlan } from '@/features/home/use-today-plan';
import { EmptyPlanCard, WhatToStudyCard } from '@/features/home/what-to-study-card';
import type { Exam, ExamProgress } from '@/types';
import { useTheme } from '@/hooks/use-theme';
import {
  formatDaysLeft,
  formatDaysLeftShort,
  formatExamCountdown,
  formatFullDate,
} from '@/utils/date';

/**
 * Home answers one question — "cosa faccio oggi" — and nothing else.
 *
 * Four blocks, in this order: greeting + date, the focus exam's numbers,
 * the plan (time chips + today's activities), and one grouped pair of rows
 * pointing at the screens that own everything else. "Inizia sessione" is
 * pinned above the tab bar rather than living inside the plan card, so the
 * single primary action stays under the thumb however far the list scrolls.
 *
 * Everything that used to live here has a better home: progress in its own
 * tab, upcoming items in Calendario, Planner AI and Materiale on the exam
 * they belong to, Aurey in the global launcher, and creation behind the
 * header's "+".
 */
export default function HomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const data = useHomeData();
  const plan = useTodayPlan(data.focusExam, data.topics, data.defaultMinutes);
  const onScroll = useAureyScrollReporter();
  const opening = useOpeningMoment();

  const [refreshing, setRefreshing] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  // Empty stays empty: `greetingWithName` then closes the greeting without a
  // name ("Buongiorno.") rather than addressing someone as "Studente".
  const firstName = data.profile.name.trim().split(/\s+/)[0] ?? '';

  const onRefresh = async () => {
    setRefreshing(true);
    await data.reload();
    setRefreshing(false);
  };

  const startNext = async () => {
    if (!plan.nextTask) return;
    const sessionId = await plan.start(plan.nextTask);
    if (sessionId) router.push({ pathname: '/session/[sessionId]', params: { sessionId } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{
          paddingHorizontal: theme.spacing.xl,
          // This screen draws no header, so it owns its top inset.
          paddingTop: insets.top + theme.spacing.xl,
          // Only the floating tab bar to clear now: "Inizia sessione" moved
          // inside the plan card, where the thing it starts actually is.
          paddingBottom: tabBarHeight + theme.spacing['2xl'],
          gap: theme.spacing.xl,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.accent}
            colors={[theme.colors.accent]}
          />
        }>
        <Header
          greeting={greetingWithName(firstName)}
          // Only on the day's first look: the rest of the day the date line
          // is enough, and a changing subtitle on every tab switch would
          // read as noise.
          opening={opening.firstOpenToday ? openingLine(data.focusProgress?.daysLeft ?? null) : null}
          countdown={
            data.focusExam && data.focusProgress
              ? // `formatDaysLeftShort`, not `formatDaysLeft`: this line reads
                // "1 ottobre · 9 giorni a Programmazione II", and "Tra 9
                // giorni a…" pushed it onto a second line for nothing.
                `${formatDaysLeftShort(data.focusProgress.daysLeft)} a ${data.focusExam.name}`
              : null
          }
          onAdd={() => setAddMenuOpen(true)}
        />

        {data.loading ? (
          <View style={{ gap: theme.spacing.xl }}>
            <Skeleton height={132} radius={theme.radius.card} />
            <Skeleton height={220} radius={theme.radius.card} />
          </View>
        ) : data.error ? (
          <ErrorState onRetry={data.reload} />
        ) : data.empty ? (
          <EmptyState
            title={EMPTY.courses.title}
            description={EMPTY.courses.description}
            actionLabel={EMPTY.courses.action}
            onAction={() => router.push('/add/course')}
          />
        ) : (
          <>
            {opening.milestones.length > 0 ? (
              <FadeIn>
                <MilestoneLines lines={opening.milestones} />
              </FadeIn>
            ) : null}

            {/* The day's work first, the recap after it. Home is read top
                to bottom once in the morning: what to do now earns the top
                of the page, and the exam's numbers are what you check
                afterwards. */}
            <FadeIn delay={opening.firstOpenToday ? 80 : 0}>
              <QuickActions />
            </FadeIn>

            <FadeIn delay={50}>
              {data.focusExam ? (
                <WhatToStudyCard exam={data.focusExam} plan={plan} onStart={startNext} />
              ) : (
                <EmptyPlanCard onAddExam={() => router.push('/add/exam')} />
              )}
            </FadeIn>

            <FadeIn delay={100}>
              <ElsewhereRows
                focusExam={data.focusExam}
                focusProgress={data.focusProgress}
                nextUpTitle={data.upcoming[0]?.title}
                nextUpDaysLeft={data.upcoming[0]?.daysLeft}
                overallPercent={
                  data.examProgressList.length > 0
                    ? Math.round(data.overallCompletion * 100)
                    : null
                }
              />
            </FadeIn>
          </>
        )}
      </Animated.ScrollView>

      <HomeAddMenu visible={addMenuOpen} onClose={() => setAddMenuOpen(false)} />
    </View>
  );
}

function Header({
  greeting,
  opening,
  countdown,
  onAdd,
}: {
  greeting: string;
  opening: string | null;
  /** e.g. "9 giorni a Programmazione II" — folded into the date line. */
  countdown: string | null;
  onAdd: () => void;
}) {
  const theme = useTheme();

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="title">{greeting}</Text>
        {/* One line, not two: the date alone says nothing you don't know,
            and the countdown is the only part of it that changes what you
            do today. */}
        <Text variant="caption" tone="muted">
          {countdown ? `${formatFullDate()} · ${countdown}` : formatFullDate()}
        </Text>
        {opening ? (
          <Text variant="caption" tone="subtle" style={{ marginTop: theme.spacing.xs }}>
            {opening}
          </Text>
        ) : null}
      </View>
      {/* All three are the same component now. They used to be an
          `IconButton` next to two hand-built links, which is why "+" had a
          circle the other two didn't and sat a few points lower. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
        <IconButton icon="plus" label="Aggiungi" onPress={onAdd} />
        {/* `router.push`, not `<Link asChild>`: asChild hands its own anchor
            the child's props, and with a component that styles its own
            Pressable the result was an 18pt bare icon — the circle and the
            accent wash were dropped on the floor. */}
        <IconButton icon="user" label="Profilo" onPress={() => router.push('/profile')} />
        <IconButton
          icon="settings"
          label="Impostazioni"
          onPress={() => router.push('/settings')}
        />
      </View>
    </View>
  );
}

/**
 * A quiet milestone: one line, for one day, no dismiss button and nothing
 * to collect. It sits above the focus card because it's about what already
 * happened — then it's gone tomorrow (`features/home/milestones.ts`).
 */
function MilestoneLines({ lines }: { lines: string[] }) {
  const theme = useTheme();

  return (
    <View style={{ gap: theme.spacing.sm }}>
      {lines.map((line) => (
        <View
          key={line}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.sm,
            paddingVertical: theme.spacing.sm,
            paddingHorizontal: theme.spacing.md,
            borderRadius: theme.radius.base,
            backgroundColor: theme.colors.accentMuted,
          }}>
          <Icon name="check" size={15} color={theme.colors.accent} />
          <Text variant="caption" tone="accent" style={{ flex: 1 }}>
            {line}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * One grouped pair of rows standing in for the two sections Home used to
 * carry: what's coming up (Calendario owns it) and how preparation is going
 * overall (Progressi owns it). A row with no data doesn't render at all —
 * an empty card here would be exactly the noise this screen just lost.
 */
/**
 * Three shortcuts to the places Home doesn't contain: planning, Aurey, and
 * the material an exam is built from. They sit directly under the greeting
 * because they're what a student reaches for *instead of* reading the whole
 * page — the day's plan is right below, so anything that isn't the plan has
 * to be one tap, not one scroll.
 */
function QuickActions() {
  const theme = useTheme();

  const actions: { icon: IconName; label: string; href: Href }[] = [
    { icon: 'plan', label: 'Pianifica', href: '/planner' },
    { icon: 'sparkle', label: 'Aurey', href: '/assistant' },
    { icon: 'book', label: 'Materiale', href: '/materials' },
  ];

  return (
    <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
      {actions.map((action) => (
        // The `flex: 1` has to be on this wrapper: `Card`'s own style lands
        // on the surface *inside* its pressable, so three cards given flex
        // still sized themselves to their labels and left a gap on the
        // right.
        <View key={action.label} style={{ flex: 1 }}>
          <Card
            onPress={() => router.push(action.href)}
            haptic="selection"
            padded={false}
            style={{
              height: 66,
              paddingHorizontal: theme.spacing.md,
              paddingVertical: theme.spacing.md,
              justifyContent: 'space-between',
            }}>
            <Icon name={action.icon} size={18} color={theme.colors.accent} />
            <Text variant="caption" style={{ fontSize: 13, fontFamily: theme.fontFamily.semibold }}>
              {action.label}
            </Text>
          </Card>
        </View>
      ))}
    </View>
  );
}

function ElsewhereRows({
  focusExam,
  focusProgress,
  nextUpTitle,
  nextUpDaysLeft,
  overallPercent,
}: {
  focusExam: Exam | null;
  focusProgress: ExamProgress | null;
  nextUpTitle?: string;
  nextUpDaysLeft?: number;
  overallPercent: number | null;
}) {
  const theme = useTheme();
  const hasUpcoming = nextUpTitle !== undefined && nextUpDaysLeft !== undefined;
  const hasFocus = focusExam !== null && focusProgress !== null;
  if (!hasFocus && !hasUpcoming && overallPercent === null) return null;

  return (
    <ListSection>
      {hasFocus ? (
        // The focus exam as one row with its bar, not as a second hero card
        // above the plan. Two large percentages stacked on one screen made
        // the page look like a dashboard; here the number is where you go
        // looking for it, under the day's work.
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${focusExam.name}, ${Math.round(focusProgress.completion * 100)}% preparato, ${formatExamCountdown(focusProgress.daysLeft)}`}
          onPress={() =>
            router.push({ pathname: '/exam/[examId]', params: { examId: focusExam.id } })
          }
          android_ripple={{ color: theme.colors.accentMuted }}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.md,
            paddingHorizontal: theme.spacing.lg,
            paddingVertical: theme.spacing.md,
            opacity: pressed ? 0.7 : 1,
          })}>
          <View style={{ flex: 1, gap: theme.spacing.sm }}>
            <Text variant="bodyMedium">{focusExam.name}</Text>
            <ProgressBar value={focusProgress.completion} />
          </View>
          <Text
            variant="body"
            style={{ ...theme.typeScale.title3, color: theme.colors.accent }}>
            {Math.round(focusProgress.completion * 100)}%
          </Text>
        </Pressable>
      ) : null}
      {hasUpcoming ? (
        <ListRow
          icon="calendar"
          title="Prossimi impegni"
          subtitle={`${nextUpTitle} · ${formatDaysLeft(nextUpDaysLeft)}`}
          onPress={() => router.push('/(tabs)/calendario')}
        />
      ) : null}
      {overallPercent !== null ? (
        <ListRow
          icon="progress"
          // Says which exams it covers: three centimetres above, the focus
          // card shows a different percentage for the nearest exam alone,
          // and two bare numbers on one screen read as a contradiction.
          title="Preparazione su tutti gli esami"
          value={`${overallPercent}%`}
          onPress={() => router.push('/(tabs)/progressi')}
        />
      ) : null}
    </ListSection>
  );
}

