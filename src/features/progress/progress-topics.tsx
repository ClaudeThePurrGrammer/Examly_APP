import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import type { BadgeTone } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ContextMenuSheet } from '@/components/ui/context-menu-sheet';
import { FadeIn } from '@/components/ui/fade-in';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { TopicRow } from '@/components/ui/topic-row';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { TopicPreviewSheet } from '@/features/exams/topic-preview-sheet';
import {
  canExpand,
  filterTopicEntries,
  shortExamLabels,
  visibleTopics,
  type TopicFilter,
} from '@/features/progress/progress-logic';
import { markTopicReviewed, openTopicQuiz, studyTopic } from '@/features/progress/topic-actions';
import type { ExamProgressEntry, TopicProgressEntry } from '@/features/progress/use-progress-data';
import { useTheme } from '@/hooks/use-theme';
import { topicStatus, type TopicStatus } from '@/services/progress.service';

const STATUS_TONE: Record<TopicStatus, BadgeTone> = {
  attenzione: 'warm',
  'in-corso': 'neutral',
  consolidato: 'success',
};

export type ProgressTopicsProps = {
  entries: TopicProgressEntry[];
  /** Source of the filter chips; one chip per exam, hidden when there is only one exam. */
  exams: ExamProgressEntry[];
  filter: TopicFilter;
  onPickExam: (examId: string | null) => void;
  /**
   * Bumps on every filter change. It keys the list's `FadeIn` so the new
   * selection arrives with the board's 240 ms swap, and collapses the list
   * back to its first rows. 0 = nothing changed yet, the list takes the
   * page's own staggered entrance instead.
   */
  filterRev: number;
};

/** "Da riprendere": filter chips per exam, the weakest topics first, 5 shown and "Mostra tutti (N)". */
export function ProgressTopics({ entries, exams, filter, onPickExam, filterRev }: ProgressTopicsProps) {
  const theme = useTheme();
  const [preview, setPreview] = useState<TopicProgressEntry | null>(null);
  const [menuEntry, setMenuEntry] = useState<TopicProgressEntry | null>(null);
  // Remembers *which* filter revision was expanded, so a filter change collapses the
  // list again without an effect having to reset the state.
  const [expandedRev, setExpandedRev] = useState<number | null>(null);
  const showAll = expandedRev === filterRev;

  const chips = useMemo(() => {
    // Chips follow the exam date, like the board (Statistica, Calcolo, Fisica).
    const byDate = [...exams].sort((a, b) => a.exam.date.localeCompare(b.exam.date));
    const labels = shortExamLabels(
      byDate.map((entry) => ({ id: entry.exam.id, name: entry.courseName || entry.exam.name })),
    );
    return byDate.map((entry) => ({ id: entry.exam.id, label: labels[entry.exam.id] }));
  }, [exams]);

  const filtered = useMemo(() => filterTopicEntries(entries, filter), [entries, filter]);
  const shown = visibleTopics(filtered, showAll);
  const menuTopic = menuEntry?.topic ?? null;
  const initial = filterRev === 0;

  if (entries.length === 0) return null;

  return (
    <View style={{ gap: theme.spacing.sm }}>
      {/* Siblings, never nested: the two FadeIns would add up (CLAUDE.md). */}
      <FadeIn delay={120} style={{ gap: theme.spacing.sm }}>
        <Text
          accessibilityRole="header"
          style={{
            ...theme.typeV2.sectionLabel,
            color: theme.colors.textSubtle,
            textTransform: 'uppercase',
          }}>
          Da riprendere
        </Text>
        {chips.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            // Bleeds to the screen edges (the page margin is the scaffold's) so chips scroll under them.
            style={{ marginHorizontal: -theme.spacing.xl }}
            contentContainerStyle={{
              paddingHorizontal: theme.spacing.xl,
              paddingTop: 2,
              paddingBottom: 4,
              gap: theme.spacing.sm,
            }}>
            <FilterChip label="Tutti" selected={filter.examId === null} onPress={() => onPickExam(null)} />
            {chips.map((chip) => (
              <FilterChip
                key={chip.id}
                label={chip.label}
                selected={filter.examId === chip.id}
                onPress={() => onPickExam(chip.id)}
              />
            ))}
          </ScrollView>
        ) : null}
      </FadeIn>

      <FadeIn
        key={filterRev}
        delay={initial ? 120 : 0}
        duration={initial ? undefined : 240}
        drift={initial ? 12 : 6}>
        <Card v2 padded={false} style={{ overflow: 'hidden' }}>
          {shown.length === 0 ? (
            <Text
              style={{
                ...theme.typeV2.bodySmall,
                color: theme.colors.textMuted,
                textAlign: 'center',
                padding: theme.spacing.xl,
              }}>
              Nessun argomento con questi filtri.
            </Text>
          ) : (
            shown.map((entry, index) => {
              const status = topicStatus(entry.topic.mastery);
              return (
                <TopicRow
                  key={entry.topic.id}
                  variant="ticks"
                  title={entry.topic.title}
                  subtitle={entry.courseName || entry.examName}
                  masteryPercent={Math.round((entry.topic.mastery / 4) * 100)}
                  statusLabel={status.label}
                  statusTone={STATUS_TONE[status.status]}
                  showDivider={index > 0}
                  onPress={() => setPreview(entry)}
                  onLongPress={() => setMenuEntry(entry)}
                />
              );
            })
          )}
          {canExpand(filtered.length) ? (
            <ShowAllButton
              expanded={showAll}
              total={filtered.length}
              onPress={() => setExpandedRev(showAll ? null : filterRev)}
            />
          ) : null}
        </Card>
      </FadeIn>

      <TopicPreviewSheet
        topic={preview?.topic ?? null}
        subtitle={preview ? preview.courseName || preview.examName : undefined}
        onClose={() => setPreview(null)}
        onStudy={(topic) => void studyTopic(topic)}
      />

      <ContextMenuSheet
        visible={menuEntry !== null}
        onClose={() => setMenuEntry(null)}
        title={menuTopic?.title ?? ''}
        actions={
          menuTopic
            ? [
                { icon: 'play', label: 'Studia', onPress: () => void studyTopic(menuTopic) },
                {
                  icon: 'check',
                  label: 'Quiz',
                  subtitle: 'L’unica cosa che muove la padronanza',
                  onPress: () => openTopicQuiz(menuTopic),
                },
                {
                  icon: 'clock',
                  label: 'Segna come ripassato',
                  subtitle: 'Registra un ripasso di oggi, senza toccare la padronanza',
                  onPress: () => void markTopicReviewed(menuTopic),
                },
              ]
            : []
        }
      />
    </View>
  );
}

/**
 * The board's filter pill: 36 high, filled `accentFill` with white text when
 * selected, otherwise a card with a hairline. Local on purpose: the shared
 * `Chip` is a wash-on-muted pill, a different look.
 */
function FilterChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      android_ripple={{ color: theme.colors.accentMuted }}
      style={({ pressed }) => ({
        height: 36,
        paddingHorizontal: 14,
        borderRadius: theme.radius.pill,
        borderWidth: theme.borderWidth.hairline,
        borderColor: selected ? theme.colors.accentFill : theme.colors.border,
        backgroundColor: selected ? theme.colors.accentFill : theme.colors.card,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}>
      <Text
        style={{
          ...theme.typeV2.bodySmall,
          lineHeight: 18,
          fontFamily: theme.fontFamily.medium,
          color: selected ? theme.colors.onAccentFill : theme.colors.text,
        }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** "Mostra tutti (N)" / "Mostra meno", with a chevron that turns over in 220 ms. */
function ShowAllButton({
  expanded,
  total,
  onPress,
}: {
  expanded: boolean;
  total: number;
  onPress: () => void;
}) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const turn = useAnimatedStyle(() => ({
    transform: [
      // Down-pointing when collapsed (right chevron turned 90deg), up when open.
      {
        rotate: withTiming(expanded ? '270deg' : '90deg', {
          duration: reducedMotion ? 0 : 220,
          easing: theme.motion.easing.press,
        }),
      },
    ],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={expanded ? 'Mostra meno' : `Mostra tutti, ${total} argomenti`}
      accessibilityState={{ expanded }}
      onPress={onPress}
      android_ripple={{ color: theme.colors.accentMuted }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: 14,
        paddingHorizontal: theme.spacing.lg,
        borderTopWidth: theme.borderWidth.hairline,
        borderTopColor: theme.colors.border,
        opacity: pressed ? 0.7 : 1,
      })}>
      <Text style={{ ...theme.typeV2.rowTitle, color: theme.colors.accent }}>
        {expanded ? 'Mostra meno' : `Mostra tutti (${total})`}
      </Text>
      <Animated.View style={turn}>
        <Icon name="chevron-right" size={16} strokeWidth={2} color={theme.colors.accent} />
      </Animated.View>
    </Pressable>
  );
}
