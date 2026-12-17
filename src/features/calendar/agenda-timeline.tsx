import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  LinearTransition,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { FadeIn } from '@/components/ui/fade-in';
import { hapticFor } from '@/components/ui/haptics';
import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { SwipeableRow } from '@/components/ui/swipeable-row';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { buildDayItems, type AgendaItem } from '@/features/agenda/group-sessions';
import type { AgendaDay } from '@/features/calendar/agenda-section';
import { KIND_META } from '@/features/calendar/kind-meta';
import { useTheme } from '@/hooks/use-theme';
import type { CalendarEvent } from '@/services/calendar.service';
import type { ISODate } from '@/types';
import { WEEKDAY_LABELS, formatDuration, formatExamDate, weekdayOf } from '@/utils/date';

export type AgendaTimelineProps = {
  days: AgendaDay[];
  today: ISODate;
  tomorrow: ISODate;
  onOpen: (event: CalendarEvent) => void;
  onCompleteTask: (event: CalendarEvent) => void;
  onPostponeTask: (event: CalendarEvent) => void;
  onMoveSession: (event: CalendarEvent) => void;
  /**
   * The Agenda board's entrance: every head and row rises on its own, 32 ms
   * apart. Off by default because Calendario already wraps this in a `FadeIn`
   * and entrances must never nest. Remount (`key`) to replay.
   */
  staggered?: boolean;
  /** Folds three or more sessions of a day into one expandable row (Agenda board). */
  groupSessions?: boolean;
  /** Calendario prints the day's heading itself, above the card that holds this list. */
  hideHeading?: boolean;
};

/** The time column's width. Fixed, so every title in the list starts on the same line. */
const TIME_COLUMN = 44;
/** The board gives the first day 4 pt of air above it and each later one 26. */
const FIRST_HEAD_TOP = 4;
const NEXT_HEAD_TOP = 26;

/** "Oggi · 1 ottobre", "Domani · 2 ottobre", "Sab 3 ottobre". */
function headingFor(date: ISODate, today: ISODate, tomorrow: ISODate): string {
  if (date === today) return `Oggi · ${formatExamDate(date)}`;
  if (date === tomorrow) return `Domani · ${formatExamDate(date)}`;
  return `${WEEKDAY_LABELS[weekdayOf(date)]} ${formatExamDate(date)}`;
}

function subtitleFor(event: CalendarEvent): string | null {
  const parts: string[] = [];
  if (event.subtitle) parts.push(event.subtitle);
  if (event.kind === 'lezione' && event.endTime) parts.push(`fino alle ${event.endTime}`);
  if (event.kind === 'sessione' && event.durationMinutes) {
    parts.push(formatDuration(event.durationMinutes));
  }
  return parts.length > 0 ? parts.join(' · ') : null;
}

/**
 * The agenda as a single run of days, written as a timetable rather than a
 * stack of cards: a time column on the left, a coloured rule for the kind,
 * then the event. Hairlines between rows and nothing else — on a page that is
 * nothing but list, a card around every row turns reading it into counting
 * boxes.
 *
 * It is deliberately not `AgendaSection`, which is the same data inside cards
 * and belongs under the route chart, where a card separates it from the chart
 * above. Here there is nothing to separate from.
 *
 * The list is flat (head, rows, head, rows…) rather than one view per day so
 * that each piece can carry its own staggered entrance as a sibling.
 */
export function AgendaTimeline({
  days,
  today,
  tomorrow,
  onOpen,
  onCompleteTask,
  onPostponeTask,
  onMoveSession,
  staggered = false,
  groupSessions = false,
  hideHeading = false,
}: AgendaTimelineProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  // Completing or postponing something takes a row out of the middle of the
  // list; without this the rows below jump up by their own height.
  const layout = reducedMotion
    ? undefined
    : LinearTransition.springify()
        .damping(theme.motion.spring.smooth.damping)
        .stiffness(theme.motion.spring.smooth.stiffness)
        .mass(theme.motion.spring.smooth.mass);

  const toggleGroup = (key: string) => setOpenGroups((open) => ({ ...open, [key]: !open[key] }));

  const nodes: ReactNode[] = [];
  let slot = 0;
  /** `delay`/`duration`/`drift` only matter when `staggered`; members use the board's `gin`. */
  const push = (
    key: string,
    child: ReactNode,
    entrance: { delay?: number; duration?: number; drift?: number } = {},
  ) => {
    const delay = entrance.delay ?? Math.min(slot, 10) * 32;
    slot += 1;
    nodes.push(
      staggered ? (
        <FadeIn
          key={key}
          layout={layout}
          delay={delay}
          duration={entrance.duration ?? 460}
          drift={entrance.drift ?? 10}>
          {child}
        </FadeIn>
      ) : (
        <Animated.View key={key} layout={layout}>
          {child}
        </Animated.View>
      ),
    );
  };

  days.forEach((day, dayIndex) => {
    const hasExam = day.events.some((event) => event.kind === 'esame');
    const hasDeadline = day.events.some((event) => event.kind === 'scadenza');
    const flagged = hasExam || hasDeadline;
    const headColor = hasExam
      ? theme.colors.accent
      : hasDeadline
        ? theme.colors.warm
        : day.date === today
          ? theme.colors.text
          : theme.colors.textSubtle;
    const heading = `${headingFor(day.date, today, tomorrow)}${hasExam ? ' · esame' : hasDeadline ? ' · scadenza' : ''}`;

    if (!hideHeading)
      push(
        `head-${day.date}`,
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'baseline',
            gap: theme.spacing.sm,
            paddingTop: dayIndex === 0 ? FIRST_HEAD_TOP : NEXT_HEAD_TOP,
            paddingBottom: 6,
          }}>
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={{
              ...theme.typeV2.sectionLabel,
              flex: 1,
              minWidth: 0,
              textTransform: 'uppercase',
              fontFamily: flagged ? theme.fontFamily.bold : theme.fontFamily.medium,
              color: headColor,
            }}>
            {heading}
          </Text>
          {day.studyMinutes > 0 ? (
            <Text
              style={{
                ...theme.typeV2.metaLabel,
                color: theme.colors.accent,
                fontVariant: ['tabular-nums'],
              }}>
              {formatDuration(day.studyMinutes)}
            </Text>
          ) : null}
        </View>,
      );

    if (day.events.length === 0) {
      push(`empty-${day.date}`, <FreeDay />);
      return;
    }

    const items = buildDayItems(day.date, day.events, openGroups, groupSessions);
    items.forEach((item, rowIndex) => {
      const border = {
        borderTopWidth: rowIndex > 0 ? theme.borderWidth.hairline : 0,
        borderTopColor: theme.colors.border,
      };

      if (item.type === 'group') {
        push(item.key, <GroupRow item={item} borderStyle={border} onToggle={() => toggleGroup(item.key)} />);
        return;
      }

      const { event } = item;
      const member = item.memberIndex !== null;
      push(
        event.id,
        <View style={border}>
          <EventRow
            event={event}
            onOpen={onOpen}
            onCompleteTask={onCompleteTask}
            onPostponeTask={onPostponeTask}
            onMoveSession={onMoveSession}
          />
        </View>,
        // The board's `gin`: group members drop in from 6 pt above, 40 ms apart.
        member ? { delay: (item.memberIndex ?? 0) * 40, duration: 260, drift: -6 } : undefined,
      );
    });
  });

  return <View>{nodes}</View>;
}

/** A day with nothing on it: the board's cup, breathing between 1 and 0.55. */
function FreeDay() {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const pulse = useSharedValue(1);

  // Started on mount of this component only; it stops with it.
  useEffect(() => {
    if (reducedMotion) return;
    pulse.value = withRepeat(
      withTiming(0.55, { duration: 1200, easing: theme.motion.easing.breath }),
      -1,
      true,
    );
    return () => cancelAnimation(pulse);
  }, [pulse, reducedMotion, theme.motion.easing.breath]);

  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingTop: 14,
        paddingBottom: 6,
      }}>
      <Animated.View
        style={style}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <Svg
          width={22}
          height={22}
          viewBox="0 0 24 24"
          fill="none"
          stroke={theme.colors.accent}
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round">
          <Path d="M4.5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z" />
          <Path d="M15.5 11.5h1.5a2.5 2.5 0 0 1 0 5h-1.8" />
          <Path d="M3 21.5h14" opacity={0.5} />
        </Svg>
      </Animated.View>
      <Text style={{ ...theme.typeV2.body, color: theme.colors.textMuted }}>Niente in programma.</Text>
    </View>
  );
}

/** Time column, 3 pt kind rule, title and subtitle: the part every row shares. */
function RowBody({
  event,
  rule,
  subtitle,
  trailing,
}: {
  event: { startTime?: string; title: string };
  rule: string;
  subtitle: string | null;
  trailing?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <>
      <Text
        numberOfLines={1}
        style={{
          ...theme.typeV2.meta,
          width: TIME_COLUMN,
          paddingTop: 2,
          color: theme.colors.textSubtle,
          fontVariant: ['tabular-nums'],
        }}>
        {event.startTime ?? '-'}
      </Text>
      <View style={{ width: 3, borderRadius: 2, backgroundColor: rule }} />
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <Text style={{ ...theme.typeV2.rowTitle, lineHeight: 21, color: theme.colors.text }}>
          {event.title}
        </Text>
        {subtitle ? (
          <Text style={{ ...theme.typeV2.footnote, color: theme.colors.textMuted }}>{subtitle}</Text>
        ) : null}
      </View>
      {trailing}
    </>
  );
}

function GroupRow({
  item,
  borderStyle,
  onToggle,
}: {
  item: Extract<AgendaItem, { type: 'group' }>;
  borderStyle: { borderTopWidth: number; borderTopColor: string };
  onToggle: () => void;
}) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const duration = theme.motion.duration.base;
  const easing = theme.motion.easing.press;
  const { open } = item;
  const first = item.sessions[0];
  const total = formatDuration(item.totalMinutes);
  const subtitle = item.commonSubtitle ? `${item.commonSubtitle} · ${total}` : total;
  const count = `${item.sessions.length} sessioni`;

  // Turned by the open flag on the UI thread, so no shared value is written from an effect.
  const chevron = useAnimatedStyle(() => ({
    transform: [
      {
        rotate: reducedMotion
          ? open
            ? '180deg'
            : '0deg'
          : withTiming(open ? '180deg' : '0deg', { duration, easing }),
      },
    ],
  }));

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${count}, ${total}, premi per ${open ? 'chiudere' : 'aprire'}`}
      accessibilityState={{ expanded: open }}
      onPress={onToggle}
      style={{
        ...borderStyle,
        flexDirection: 'row',
        gap: theme.spacing.md,
        paddingVertical: theme.spacing.md,
      }}>
      <RowBody
        event={{ startTime: first.startTime, title: count }}
        rule={theme.colors.accent}
        subtitle={subtitle}
        trailing={
          <Animated.View style={[{ alignSelf: 'center' }, chevron]}>
            {/* No chevron-down glyph in Icon: the right one, turned a quarter. */}
            <View style={{ transform: [{ rotate: '90deg' }] }}>
              <Icon name="chevron-right" size={18} color={theme.colors.textMuted} />
            </View>
          </Animated.View>
        }
      />
    </PressableScale>
  );
}

function EventRow({
  event,
  onOpen,
  onCompleteTask,
  onPostponeTask,
  onMoveSession,
}: {
  event: CalendarEvent;
  onOpen: (event: CalendarEvent) => void;
  onCompleteTask: (event: CalendarEvent) => void;
  onPostponeTask: (event: CalendarEvent) => void;
  onMoveSession: (event: CalendarEvent) => void;
}) {
  const theme = useTheme();
  const rule = KIND_META[event.kind].tint(theme).color;
  const subtitle = subtitleFor(event);
  const isTask = event.kind === 'task';
  const swipeable = isTask || (event.kind === 'sessione' && event.editable);

  const row = (
    accessibilityActions?: { name: string; label: string }[],
    onAccessibilityAction?: (name: string) => void,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${event.title}${subtitle ? `, ${subtitle}` : ''}`}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={
        onAccessibilityAction
          ? (nativeEvent) => onAccessibilityAction(nativeEvent.nativeEvent.actionName)
          : undefined
      }
      onPress={() => onOpen(event)}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: theme.spacing.md,
        paddingVertical: theme.spacing.md,
        // The board dims only the rows that cannot be swiped (`plain`).
        opacity: pressed && !swipeable ? 0.6 : 1,
      })}>
      <RowBody event={event} rule={rule} subtitle={subtitle} />
    </Pressable>
  );

  if (isTask) {
    return (
      <SwipeableRow
        background={theme.colors.background}
        leftAction={{
          label: 'Completa',
          icon: 'check',
          color: theme.colors.accent,
          haptic: 'completed',
          onTrigger: () => onCompleteTask(event),
        }}
        rightAction={{
          label: 'Rimanda',
          icon: 'clock',
          color: theme.colors.warm,
          haptic: 'postponed',
          onTrigger: () => onPostponeTask(event),
        }}>
        {row(
          [
            { name: 'complete', label: 'Completa' },
            { name: 'postpone', label: 'Rimanda' },
          ],
          (name) => {
            if (name === 'complete') {
              void hapticFor('completed');
              onCompleteTask(event);
            }
            if (name === 'postpone') {
              void hapticFor('postponed');
              onPostponeTask(event);
            }
          },
        )}
      </SwipeableRow>
    );
  }

  if (swipeable) {
    return (
      <SwipeableRow
        background={theme.colors.background}
        rightAction={{
          label: 'Sposta a domani',
          icon: 'clock',
          color: theme.colors.warm,
          haptic: 'postponed',
          onTrigger: () => onMoveSession(event),
        }}>
        {row([{ name: 'postpone', label: 'Sposta a domani' }], () => {
          void hapticFor('postponed');
          onMoveSession(event);
        })}
      </SwipeableRow>
    );
  }

  return row();
}
