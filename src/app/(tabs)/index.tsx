import { useBottomTabBarHeight } from 'expo-router/tabs';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { ScreenScaffold } from '@/components/layout/screen-scaffold';
import { Breathe } from '@/components/ui/breathe';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FadeIn } from '@/components/ui/fade-in';
import { HeroCard } from '@/components/ui/hero';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useCountUp } from '@/components/ui/use-count-up';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { EMPTY } from '@/constants/copy';
import { ExamDateRow } from '@/features/exams/exam-date-row';
import { AccountMenu } from '@/features/home/account-menu';
import type { HomeSummary, StreakBar } from '@/features/home/home-summary';
import { useHomeData } from '@/features/home/use-home-data';
import { useTheme } from '@/hooks/use-theme';
import { formatExamDate, formatFullDate } from '@/utils/date';

/** Bento rows (board: 82 + 82 with a 12 gap; the streak tile spans both). */
const BENTO_ROW = 82;
const BENTO_GAP = 12;
const STREAK_BARS_HEIGHT = 34;
/** A day with nothing done still shows a stub, as on the board's last bar. */
const STREAK_BAR_MIN = 6;

/** "3 h 10 min", "45 min", "2 h" — the board's spacing, not `formatDuration`'s "3h 10m". */
function formatHoursMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/**
 * Home v2 (board `Home2`): greeting, the next exam's countdown on the green
 * card, a bento of streak / today / materials, and the next three exams.
 *
 * Every block is its own `FadeIn`, side by side and never nested, on the
 * board's 0/60/120/160/200/240 ms stagger. The bento's left tile and right
 * column are plain Views around their FadeIns for the same reason.
 */
export default function HomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const data = useHomeData();
  const [refreshing, setRefreshing] = useState(false);
  const firstName = data.profile.name.trim().split(/\s+/)[0] ?? '';

  const onRefresh = async () => {
    setRefreshing(true);
    await data.reload();
    setRefreshing(false);
  };

  return (
    <ScreenScaffold
      eyebrow={formatFullDate()}
      title={firstName ? `Ciao ${firstName}` : 'Ciao'}
      titleStyle={theme.typeV2.pageTitle}
      headerActions={<AccountMenu initial={firstName.charAt(0).toUpperCase()} />}
      bottomInset={tabBarHeight}
      onRefresh={onRefresh}
      refreshing={refreshing}
      // The board's column: 9 pt under the status bar, 14 between blocks.
      contentContainerStyle={{ paddingTop: insets.top + 9, gap: theme.spacing.section }}>
      {data.loading ? (
        <HomeSkeleton />
      ) : data.error ? (
        <ErrorState onRetry={data.reload} />
      ) : data.empty || !data.summary ? (
        <EmptyState
          title={EMPTY.courses.title}
          description={EMPTY.courses.description}
          actionLabel={EMPTY.courses.action}
          onAction={() => router.push('/add/course')}
        />
      ) : (
        <HomeContent summary={data.summary} />
      )}
    </ScreenScaffold>
  );
}

function HomeContent({ summary }: { summary: HomeSummary }) {
  const theme = useTheme();

  return (
    <>
      <FadeIn delay={60}>
        {summary.focus ? (
          <NextExamCard focus={summary.focus} />
        ) : (
          <EmptyState
            title={EMPTY.exams.title}
            description={EMPTY.exams.description}
            actionLabel={EMPTY.exams.action}
            onAction={() => router.push('/add/exam')}
          />
        )}
      </FadeIn>

      <View style={{ flexDirection: 'row', gap: BENTO_GAP }}>
        <FadeIn delay={120} style={{ flex: 1 }}>
          <StreakTile streak={summary.streak} bars={summary.bars} />
        </FadeIn>
        <View style={{ flex: 1, gap: BENTO_GAP }}>
          <FadeIn delay={160}>
            <BentoTile
              label="Oggi"
              value={formatHoursMinutes(summary.today.minutes)}
              caption={`${summary.today.plannedCount} ${plural(summary.today.plannedCount, 'sessione pianificata', 'sessioni pianificate')}`}
              // Decision 7: the Planner's only door on Home v2.
              onPress={() => router.push('/planner')}
            />
          </FadeIn>
          <FadeIn delay={200}>
            <BentoTile
              label="Materiali"
              value={`${summary.unorganizedMaterials} ${plural(summary.unorganizedMaterials, 'nuovo', 'nuovi')}`}
              caption={summary.unorganizedMaterials > 0 ? 'da riordinare' : 'tutto in ordine'}
              onPress={() => router.push('/materials')}
            />
          </FadeIn>
        </View>
      </View>

      {summary.upcomingExams.length > 0 ? (
        <FadeIn delay={240}>
          <Card
            padded={false}
            v2
            style={{ padding: 16, paddingBottom: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={theme.typeV2.rowTitle}>Prossimi esami</Text>
              <Pressable accessibilityRole="link" hitSlop={12} onPress={() => router.push('/(tabs)/esami')}>
                <Text style={{ ...theme.typeV2.eyebrow, color: theme.colors.accent }}>Vedi tutti</Text>
              </Pressable>
            </View>
            <View style={{ height: 8 }} />
            {summary.upcomingExams.map((row, index) => (
              <View key={row.exam.id}>
                {index > 0 ? <View style={{ height: 1, backgroundColor: theme.colors.separator }} /> : null}
                <ExamDateRow
                  name={row.exam.name}
                  date={row.exam.date}
                  daysLeft={row.daysLeft}
                  credits={row.credits}
                  behind={row.behind}
                  onPress={() => router.push({ pathname: '/exam/[examId]', params: { examId: row.exam.id } })}
                />
              </View>
            ))}
          </Card>
        </FadeIn>
      ) : null}
    </>
  );
}

function NextExamCard({ focus }: { focus: NonNullable<HomeSummary['focus']> }) {
  const theme = useTheme();
  // Climbs once, 250 ms after the card appears, then stays still.
  const days = useCountUp(0, focus.daysLeft, 900, 250);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Prossimo esame: ${focus.exam.name}, tra ${focus.daysLeft} ${plural(focus.daysLeft, 'giorno', 'giorni')}, preparazione ${focus.preparation}%`}
      onPress={() => router.push({ pathname: '/exam/[examId]', params: { examId: focus.exam.id } })}>
      <HeroCard
        style={{
          paddingTop: 20,
          paddingRight: 20,
          paddingBottom: 20,
          paddingLeft: 22,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
        }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ ...theme.typeV2.eyebrow, color: theme.hero.onMuted }}>Prossimo esame</Text>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
            <Text style={{ ...theme.typeV2.countdown, color: theme.hero.on, fontVariant: ['tabular-nums'] }}>
              {days}
            </Text>
            <Text
              style={{
                fontFamily: theme.fontFamily.medium,
                fontSize: 20,
                lineHeight: 24,
                color: theme.hero.onSoft,
                paddingBottom: 6,
              }}>
              {plural(focus.daysLeft, 'giorno', 'giorni')}
            </Text>
          </View>
          <Text
            numberOfLines={1}
            style={{
              fontFamily: theme.fontFamily.medium,
              fontSize: 15,
              lineHeight: 20,
              color: theme.hero.on,
            }}>
            {focus.exam.name} · {formatExamDate(focus.exam.date)}
          </Text>
        </View>
        <ProgressRing
          value={focus.preparation / 100}
          size={84}
          strokeWidth={6}
          tone="onHero"
          durationMs={1100}
          delayMs={300}
          label={
            <Text
              style={{
                fontFamily: theme.fontFamily.semibold,
                fontSize: 20,
                lineHeight: 24,
                color: theme.hero.on,
              }}>
              {focus.preparation}%
            </Text>
          }
        />
      </HeroCard>
    </PressableScale>
  );
}

function StreakTile({ streak, bars }: { streak: number; bars: StreakBar[] }) {
  const theme = useTheme();
  const peak = Math.max(1, ...bars.map((bar) => bar.minutes));

  return (
    <Card
      onPress={() => router.push('/(tabs)/progressi')}
      padded={false}
      v2
      style={{ height: BENTO_ROW * 2 + BENTO_GAP, padding: 16, justifyContent: 'space-between' }}>
      <View>
        <Text style={{ ...theme.typeV2.eyebrow, color: theme.colors.textMuted }}>Serie di studio</Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
          <Text
            style={{ ...theme.typeV2.bigStat, color: theme.colors.accent, fontVariant: ['tabular-nums'] }}>
            {streak}
          </Text>
          <Text
            style={{
              fontFamily: theme.fontFamily.medium,
              fontSize: 14,
              lineHeight: 18,
              color: theme.colors.textSubtle,
              paddingBottom: 4,
            }}>
            {plural(streak, 'giorno', 'giorni')}
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: STREAK_BARS_HEIGHT }}>
        {bars.map((bar, index) => (
          <StreakBarView
            key={bar.date}
            bar={bar}
            index={index}
            height={Math.max(STREAK_BAR_MIN, Math.round((bar.minutes / peak) * STREAK_BARS_HEIGHT))}
          />
        ))}
      </View>
    </Card>
  );
}

/**
 * One bar: grows from the bottom (scaleY 0.15 → 1, 520 ms, staggered 40 ms)
 * on mount. Today's bar is full strength and breathes; past days are 0.35,
 * tomorrow 0.15 — the board's three weights.
 */
function StreakBarView({ bar, index, height }: { bar: StreakBar; index: number; height: number }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const grow = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) return;
    grow.value = withDelay(
      300 + 40 * index,
      withTiming(1, { duration: 520, easing: theme.motion.easing.out }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const growStyle = useAnimatedStyle(() => ({
    opacity: grow.value,
    transform: [{ scaleY: 0.15 + grow.value * 0.85 }],
  }));

  const fill: ViewStyle = {
    width: 12,
    height,
    borderRadius: theme.radius.bar,
    backgroundColor: theme.colors.accent,
    opacity: bar.isToday ? 1 : bar.isFuture ? 0.15 : 0.35,
  };

  return (
    <Animated.View style={[{ transformOrigin: 'bottom' }, growStyle]}>
      {bar.isToday ? <Breathe min={0.4} delay={1000} style={fill} /> : <View style={fill} />}
    </Animated.View>
  );
}

function BentoTile({
  label,
  value,
  caption,
  onPress,
}: {
  label: string;
  value: string;
  caption: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Card
      onPress={onPress}
      padded={false}
      v2
      style={{ height: BENTO_ROW, paddingVertical: 12, paddingHorizontal: 16, justifyContent: 'center' }}>
      <Text style={{ ...theme.typeV2.metaLabel, color: theme.colors.textMuted }}>{label}</Text>
      <Text numberOfLines={1} style={theme.typeV2.metric}>
        {value}
      </Text>
      <Text numberOfLines={1} style={{ ...theme.typeV2.meta, color: theme.colors.textSubtle }}>
        {caption}
      </Text>
    </Card>
  );
}

function HomeSkeleton() {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.section }}>
      <Skeleton height={124} radius={theme.radius.card} />
      <View style={{ flexDirection: 'row', gap: BENTO_GAP }}>
        <View style={{ flex: 1 }}>
          <Skeleton height={BENTO_ROW * 2 + BENTO_GAP} radius={theme.radius.card} />
        </View>
        <View style={{ flex: 1, gap: BENTO_GAP }}>
          <Skeleton height={BENTO_ROW} radius={theme.radius.card} />
          <Skeleton height={BENTO_ROW} radius={theme.radius.card} />
        </View>
      </View>
      <Skeleton height={232} radius={theme.radius.card} />
    </View>
  );
}
