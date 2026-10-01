import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { SectionHeader } from '@/components/ui/section-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ContextMenuSheet } from '@/components/ui/context-menu-sheet';
import { EmptyState } from '@/components/ui/empty-state';
import { hapticFor } from '@/components/ui/haptics';
import { SwipeableRow } from '@/components/ui/swipeable-row';
import { TaskCard } from '@/components/ui/task-card';
import { Text } from '@/components/ui/text';
import { EMPTY, PLAN_ALL_DONE, STAT_LABEL, planSummary } from '@/constants/copy';
import { TIME_OPTIONS, type TodayPlan } from '@/features/home/use-today-plan';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';
import type { PlannedTask } from '@/services/study-plan.service';
import type { Exam } from '@/types';
import { formatDuration } from '@/utils/date';

export type WhatToStudyCardProps = {
  exam: Exam;
  plan: TodayPlan;
  /** Starts the first activity that hasn't been ticked off yet. */
  onStart: () => void;
};

/**
 * Home's one working surface: how much time you have, and what to do with
 * it. The plan recomputes the moment a time chip changes — local, instant,
 * no AI call — and each activity is ticked off with a single tap.
 *
 * "Inizia sessione" closes the card, because the card is what it acts on:
 * how long you have → what to do → how much that adds up to → start. It
 * used to be pinned above the tab bar instead, which put two stacked bars
 * across the bottom of the screen — 138pt, a sixth of the display, held
 * permanently — and left the button acting at a distance on a list sitting
 * right above it. The cost is that it scrolls away with the card; by then
 * the page is showing the recap, not the decision.
 */
export function WhatToStudyCard({ exam, plan, onStart }: WhatToStudyCardProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const [menuTask, setMenuTask] = useState<PlannedTask | null>(null);
  const menuTaskDone = menuTask !== null && plan.completedTopicIds.has(menuTask.topicId);

  const completeTask = async (task: PlannedTask) => {
    await plan.complete(task);
  };

  const uncompleteTask = async (task: PlannedTask) => {
    await plan.uncomplete(task);
  };

  /**
   * One tap, both directions. The haptic differs on purpose: finishing
   * something is a success, taking it back is a plain state change — the
   * same buzz for both would make undoing feel like an achievement.
   */
  const toggleTask = async (task: PlannedTask) => {
    if (plan.completedTopicIds.has(task.topicId)) {
      void hapticFor('stateChanged');
      await uncompleteTask(task);
      return;
    }
    void hapticFor('completed');
    await completeTask(task);
  };

  const postponeTask = async (task: PlannedTask) => {
    await plan.postpone(task);
  };

  const startTask = async (task: PlannedTask) => {
    const sessionId = await plan.start(task);
    if (sessionId) router.push({ pathname: '/session/[sessionId]', params: { sessionId } });
  };

  return (
    <View style={{ gap: theme.spacing.md }}>
      {/* No section header above it and no accent outline around it: the
          card announces itself from the inside with the "ADESSO" eyebrow,
          and separates from the page by depth. A green rectangle drawn
          round the whole thing was shouting the same thing twice. */}
      <Card elevation="md" style={{ gap: theme.spacing.lg }}>
        <View style={{ gap: theme.spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.accent,
              }}
            />
            <Text variant="label" tone="accent" style={{ textTransform: 'uppercase' }}>
              Adesso
            </Text>
          </View>

          {/* Once everything is ticked off the card stops asking for more
              time as its main question and closes the day instead. The chips
              stay below: picking a longer slot is how you add to it. */}
          <Text variant="body" style={theme.typeScale.title3}>
            {plan.allDone ? PLAN_ALL_DONE.title : 'Quanto tempo hai?'}
          </Text>
          <Text variant="caption" tone="muted">
            {plan.allDone
              ? PLAN_ALL_DONE.description
              : `Il piano si aggiorna subito, in base a cosa manca su ${exam.name}.`}
          </Text>
        </View>

        {/* One row, equal widths, the selection filled rather than washed —
            this is a value picker, not a set of tags, and wrapping six tags
            over two lines made it read as one. */}
        <View style={{ flexDirection: 'row', gap: theme.spacing.xs }}>
          {TIME_OPTIONS.map((option) => {
            const selected = plan.minutes === option;
            return (
              <Pressable
                key={option}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={formatDuration(option)}
                onPress={() => plan.setMinutes(option)}
                android_ripple={{ color: theme.colors.accentMuted }}
                style={({ pressed }) => ({
                  flex: 1,
                  paddingVertical: theme.spacing.sm,
                  borderRadius: theme.radius.md,
                  alignItems: 'center',
                  backgroundColor: selected
                    ? theme.colors.accent
                    : pressed
                      ? theme.colors.grouped
                      : theme.colors.muted,
                })}>
                <Text
                  variant="caption"
                  style={{
                    fontSize: 13,
                    fontFamily: selected ? theme.fontFamily.semibold : theme.fontFamily.regular,
                    color: selected ? theme.colors.onAccent : theme.colors.textMuted,
                  }}>
                  {formatDuration(option)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {plan.tasks.length === 0 ? (
          <EmptyState
            compact
            title="Niente di urgente"
            description={`${exam.name} è in buona forma: puoi fermarti qui, o ripassare quello che ti dà meno sicurezza.`}
          />
        ) : (
          <View>
            {plan.tasks.map((task, index) => {
              const done = plan.completedTopicIds.has(task.topicId);
              return (
              <Animated.View
                key={task.id}
                layout={
                  reducedMotion
                    ? undefined
                    : LinearTransition.springify()
                        .damping(theme.motion.spring.smooth.damping)
                        .stiffness(theme.motion.spring.smooth.stiffness)
                        .mass(theme.motion.spring.smooth.mass)
                }>
                {index > 0 ? (
                  <View
                    style={{
                      height: theme.borderWidth.hairline,
                      backgroundColor: theme.colors.border,
                    }}
                  />
                ) : null}
                <SwipeableRow
                  leftAction={{
                    label: 'Completa',
                    icon: 'check',
                    color: theme.colors.success,
                    haptic: 'completed',
                    onTrigger: () => completeTask(task),
                  }}
                  rightAction={{
                    label: 'Rimanda',
                    icon: 'clock',
                    color: theme.colors.warm,
                    haptic: 'postponed',
                    onTrigger: () => postponeTask(task),
                  }}>
                  <TaskCard
                    title={task.title}
                    durationMinutes={task.durationMinutes}
                    done={done}
                    // The tap toggles. Ticking something by mistake used to
                    // need a long press and a menu to undo, which is a lot
                    // of ceremony for a checkbox; the same tap that struck
                    // the line through takes it back.
                    onPress={() => toggleTask(task)}
                    onLongPress={() => setMenuTask(task)}
                    // The swipe gestures, reachable by tapping — a screen
                    // reader can't drag a row.
                    accessibilityActions={[
                      { name: 'toggle', label: done ? 'Segna da fare' : 'Completa' },
                      { name: 'postpone', label: 'Rimanda a domani' },
                    ]}
                    onAccessibilityAction={(event) => {
                      if (event.nativeEvent.actionName === 'toggle') void toggleTask(task);
                      if (event.nativeEvent.actionName === 'postpone') {
                        void hapticFor('postponed');
                        void postponeTask(task);
                      }
                    }}
                  />
                </SwipeableRow>
              </Animated.View>
              );
            })}

            <View
              style={{
                paddingTop: theme.spacing.md,
                marginTop: theme.spacing.xs,
                borderTopWidth: theme.borderWidth.hairline,
                borderTopColor: theme.colors.border,
              }}>
              {/* The total as a figure, not as a stat block: it's the one
                  number the card exists to produce (§9.4). */}
              <Text
                variant="body"
                style={{
                  ...theme.typeScale.largeTitle,
                  fontSize: 32,
                  lineHeight: 34,
                  color: theme.colors.accent,
                }}>
                {formatDuration(plan.totalMinutes)}
              </Text>
              <Text variant="label" tone="muted" style={{ textTransform: 'uppercase', marginTop: 2 }}>
                {STAT_LABEL.planMinutes}
              </Text>
              <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
                {planSummary(plan.totalMinutes, plan.tasks.length)}
              </Text>

              {plan.allDone ? null : (
                <View style={{ marginTop: theme.spacing.lg }}>
                  <Button
                    label="Inizia sessione"
                    icon="play"
                    disabled={plan.nextTask === null}
                    onPress={onStart}
                  />
                </View>
              )}
            </View>
          </View>
        )}
      </Card>

      <ContextMenuSheet
        visible={menuTask !== null}
        onClose={() => setMenuTask(null)}
        title={menuTask?.title ?? ''}
        actions={
          menuTask
            ? [
                // The first action is the one that changes state, so it has
                // to read the state: offering "Completa" on something already
                // ticked off was the menu describing a different row.
                menuTaskDone
                  ? {
                      icon: 'clock' as const,
                      label: 'Segna come da fare',
                      subtitle: 'Torna fra le attività di oggi',
                      onPress: () => {
                        void hapticFor('stateChanged');
                        void uncompleteTask(menuTask);
                      },
                    }
                  : {
                      icon: 'check' as const,
                      label: 'Completa',
                      subtitle: `${formatDuration(menuTask.durationMinutes)} su ${exam.name}`,
                      onPress: () => {
                        void hapticFor('completed');
                        void completeTask(menuTask);
                      },
                    },
                ...(menuTaskDone
                  ? []
                  : [
                      {
                        icon: 'clock' as const,
                        label: 'Rimanda a domani',
                        subtitle: 'Esce dal piano di oggi e viene programmata per domani',
                        onPress: () => {
                          void hapticFor('postponed');
                          void postponeTask(menuTask);
                        },
                      },
                      {
                        icon: 'play' as const,
                        label: 'Inizia ora',
                        subtitle: 'Apre il timer su questa attività',
                        onPress: () => void startTask(menuTask),
                      },
                    ]),
                {
                  icon: 'topic',
                  label: 'Modifica',
                  subtitle: 'Apre l’argomento, con note e materiale',
                  onPress: () =>
                    router.push({ pathname: '/topic/[topicId]', params: { topicId: menuTask.topicId } }),
                },
              ]
            : []
        }
      />
    </View>
  );
}

/** The plan block when there's no exam to build one from — the only EmptyState Home keeps. */
export function EmptyPlanCard({ onAddExam }: { onAddExam: () => void }) {
  const theme = useTheme();

  return (
    <View style={{ gap: theme.spacing.md }}>
      <SectionHeader icon="plan" title="Il piano di oggi" />
      <Card>
        <EmptyState
          compact
          title={EMPTY.focusExam.title}
          description={EMPTY.focusExam.description}
          actionLabel={EMPTY.focusExam.action}
          onAction={onAddExam}
        />
      </Card>
    </View>
  );
}
