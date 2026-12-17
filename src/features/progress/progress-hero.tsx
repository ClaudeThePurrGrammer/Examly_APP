import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { HeroCard } from '@/components/ui/hero';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Text } from '@/components/ui/text';
import { useCountUp } from '@/components/ui/use-count-up';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import {
  STATUS_ORDER,
  distributionAria,
  heroCaption,
  legendLabel,
  type StatusCounts,
} from '@/features/progress/progress-logic';
import { useTheme } from '@/hooks/use-theme';
import type { TopicStatus } from '@/services/progress.service';

/** The board dims the levels that are not selected to 0.38; no theme token holds an opacity. */
const DIM_OPACITY = 0.38;
/** Board ring: 7 on a 72 viewBox, drawn at 96, so the stroke is 7 * 96 / 72. */
const RING_SIZE = 96;
const RING_STROKE = (7 * RING_SIZE) / 72;
/** Board delays of the three segments' entrance, weakest first. */
const SEGMENT_DELAYS = [300, 360, 420] as const;

export type ProgressHeroProps = {
  /** 0-1, average over the topics of the exams still ahead. */
  overallCompletion: number;
  upcomingExamCount: number;
  counts: StatusCounts;
  /** Legend level currently filtering the list, `null` for none. */
  activeStatus: TopicStatus | null;
  onPickStatus: (status: TopicStatus) => void;
};

/** Fill of each level, from the faintest bar (weakest) to the full white one. */
function useSegmentColors(): Record<TopicStatus, string> {
  const theme = useTheme();
  return {
    attenzione: theme.hero.barOnHeroSoft,
    'in-corso': theme.hero.barOnHeroMuted,
    consolidato: theme.hero.barOnHero,
  };
}

/**
 * One bar segment. The entrance (fade + stretch from the left, 360 ms) is
 * started from `useFocusEffect` like `FadeIn`, never from an effect body; the
 * dim for the unselected levels is a `withTiming` inside the animated style,
 * so it follows the `dimmed` prop without writing a shared value anywhere.
 */
function Segment({
  count,
  color,
  delay,
  dimmed,
}: {
  count: number;
  color: string;
  delay: number;
  dimmed: boolean;
}) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const entrance = useSharedValue(0);

  useFocusEffect(
    useCallback(() => {
      entrance.value = 0;
      entrance.value = withDelay(
        reducedMotion ? 0 : delay,
        withTiming(1, {
          duration: reducedMotion ? theme.motion.duration.reduced : 360,
          easing: theme.motion.easing.out,
        }),
      );
    }, [delay, entrance, reducedMotion, theme.motion]),
  );

  const dimStyle = useAnimatedStyle(() => ({
    opacity: withTiming(dimmed ? DIM_OPACITY : 1, { duration: reducedMotion ? 0 : 180 }),
  }));
  const entranceStyle = useAnimatedStyle(() => ({
    opacity: entrance.value,
    // Board `seg`: scaleX 0.4 -> 1 from the left edge.
    transform: [{ scaleX: reducedMotion ? 1 : 0.4 + 0.6 * entrance.value }],
    transformOrigin: ['0%', '50%', 0],
  }));

  return (
    <Animated.View style={[{ flex: count }, dimStyle]}>
      <Animated.View
        style={[{ flex: 1, borderRadius: theme.radius.bar, backgroundColor: color }, entranceStyle]}
      />
    </Animated.View>
  );
}

/**
 * The green "Preparazione media" card: ring + count-up, then the segmented
 * distribution bar and its legend. Tapping a legend entry filters the topic
 * list below; tapping it again clears the filter.
 */
export function ProgressHero({
  overallCompletion,
  upcomingExamCount,
  counts,
  activeStatus,
  onPickStatus,
}: ProgressHeroProps) {
  const theme = useTheme();
  const colors = useSegmentColors();
  const percent = Math.round(overallCompletion * 100);
  // 800 ms starting 260 ms after the card appears, in step with the ring.
  const shown = useCountUp(0, percent, 800, 260);
  const total = STATUS_ORDER.reduce((sum, status) => sum + counts[status], 0);

  return (
    <HeroCard shadow="hero" style={{ padding: 18, gap: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
        <ProgressRing
          value={overallCompletion}
          size={RING_SIZE}
          strokeWidth={RING_STROKE}
          tone="onHero"
          durationMs={800}
          delayMs={260}
          label={
            <Text
              style={{
                ...theme.typeV2.cardTitle,
                color: theme.hero.on,
                fontVariant: ['tabular-nums'],
              }}>
              {shown}%
            </Text>
          }
        />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text accessibilityRole="header" style={{ ...theme.typeV2.metric, color: theme.hero.on }}>
            Preparazione media
          </Text>
          <Text style={{ ...theme.typeV2.footnote, color: theme.hero.onMuted }}>
            {heroCaption(upcomingExamCount)}
          </Text>
        </View>
      </View>

      <View style={{ gap: 10 }}>
        {/* The bar is a picture, so it carries the spoken summary; the legend below is separately focusable. */}
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={distributionAria(counts)}
          style={{ flexDirection: 'row', gap: 3, height: 8 }}>
          {total === 0 ? (
            <View style={{ flex: 1, borderRadius: theme.radius.bar, backgroundColor: theme.hero.track }} />
          ) : (
            STATUS_ORDER.map((status, index) => (
              <Segment
                key={status}
                count={counts[status]}
                color={colors[status]}
                delay={SEGMENT_DELAYS[index]}
                dimmed={activeStatus !== null && activeStatus !== status}
              />
            ))
          )}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14 }}>
          {STATUS_ORDER.map((status) => (
            <LegendItem
              key={status}
              label={legendLabel(status, counts[status])}
              color={colors[status]}
              active={activeStatus === status}
              dimmed={activeStatus !== null && activeStatus !== status}
              onPress={() => onPickStatus(status)}
            />
          ))}
        </View>
      </View>
    </HeroCard>
  );
}

function LegendItem({
  label,
  color,
  active,
  dimmed,
  onPress,
}: {
  label: string;
  color: string;
  active: boolean;
  dimmed: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const dimStyle = useAnimatedStyle(() => ({
    opacity: withTiming(dimmed ? DIM_OPACITY : 1, { duration: reducedMotion ? 0 : 180 }),
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={active ? 'Toglie il filtro' : 'Filtra gli argomenti'}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      // The 12 pt label is only ~15 pt tall: hitSlop brings the target past the 44 pt floor.
      hitSlop={{ top: 14, bottom: 14, left: 4, right: 4 }}>
      <Animated.View style={[{ flexDirection: 'row', alignItems: 'center', gap: 6 }, dimStyle]}>
        <View style={{ width: 8, height: 8, borderRadius: theme.radius.pill, backgroundColor: color }} />
        <Text
          style={{
            ...theme.typeV2.meta,
            fontFamily: active ? theme.fontFamily.bold : theme.fontFamily.medium,
            color: theme.hero.on,
          }}>
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}
