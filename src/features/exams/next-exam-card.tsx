import { View } from 'react-native';

import { Breathe } from '@/components/ui/breathe';
import { Button } from '@/components/ui/button';
import { HeroCard } from '@/components/ui/hero';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Text } from '@/components/ui/text';
import type { ExamPace } from '@/features/exams/exam-pace';
import { useTheme } from '@/hooks/use-theme';
import type { Exam, Topic } from '@/types';
import { formatDaysLeft, formatFullDate, fromISODate } from '@/utils/date';

export type NextExamCardProps = {
  exam: Exam;
  daysLeft: number;
  /** 0–1. */
  completion: number;
  pace: ExamPace;
  /** The weakest topic, if the exam has any: what the big button studies. */
  focusTopic: Topic | null;
  onOpen: () => void;
  onLongPress: () => void;
  onStudy: (topic: Topic) => void;
  onAddTopic: () => void;
  /**
   * No programme and no material yet: its topics are stand-ins, so the card asks for the programme instead
   * of offering to study them.
   */
  missingMaterial?: boolean;
  onAddMaterial?: () => void;
};

/** Ring draw time and delay of the board (`ring` keyframes); the percentage itself is static. */
const RING_MS = 800;
const RING_DELAY_MS = 260;

/**
 * The next exam as the green card of Esami2: it answers "what do I do now"
 * with one white button. The pace line stays white even when the exam is
 * behind — the board never tints it on green, where warm text would not
 * reach 4.5:1. "In ritardo" is told by the date box of the rows below.
 */
export function NextExamCard({
  exam,
  daysLeft,
  completion,
  pace,
  focusTopic,
  onOpen,
  onLongPress,
  onStudy,
  onAddTopic,
  missingMaterial = false,
  onAddMaterial,
}: NextExamCardProps) {
  const theme = useTheme();
  const percent = Math.round(completion * 100);
  const date = fromISODate(exam.date);
  const paceLine = missingMaterial
    ? 'Manca il programma: caricalo e Aurey costruisce il percorso.'
    : pace.line;
  const canStudy = focusTopic !== null && !missingMaterial;

  return (
    <PressableScale
      onPress={onOpen}
      onLongPress={onLongPress}
      delayLongPress={350}
      accessibilityRole="button"
      // The row is one accessible element on iOS and swallows the inner button, so
      // its actions are also exposed as custom accessibility actions.
      accessibilityActions={[
        ...(canStudy ? [{ name: 'study', label: 'Studia' }] : []),
        ...(missingMaterial ? [{ name: 'upload', label: 'Carica il programma' }] : []),
        { name: 'longpress', label: 'Altre azioni' },
      ]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'longpress') onLongPress();
        else if (event.nativeEvent.actionName === 'study' && focusTopic && canStudy) onStudy(focusTopic);
        else if (event.nativeEvent.actionName === 'upload') onAddMaterial?.();
      }}
      accessibilityLabel={`Il prossimo esame: ${exam.name}, ${formatDaysLeft(daysLeft).toLowerCase()}, ${percent}% preparato, ${paceLine}`}>
      <HeroCard shadow="hero" style={{ padding: 18, gap: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Breathe
            style={{ width: 7, height: 7, borderRadius: theme.radius.pill, backgroundColor: theme.hero.on }}
          />
          <Text
            style={{
              ...theme.typeV2.sectionLabel,
              fontFamily: theme.fontFamily.semibold,
              color: theme.hero.onMuted,
              textTransform: 'uppercase',
            }}>
            {`Il prossimo · ${formatDaysLeft(daysLeft)}`}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <ProgressRing
            value={completion}
            size={76}
            // 7 on the board's 72-unit viewBox, scaled to the 76 pt ring.
            strokeWidth={7.4}
            tone="onHero"
            durationMs={RING_MS}
            delayMs={RING_DELAY_MS}
            label={
              <Text
                style={{
                  ...theme.typeV2.sheetTitle,
                  color: theme.hero.on,
                  fontVariant: ['tabular-nums'],
                }}>
                {percent}%
              </Text>
            }
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            {/* No numberOfLines: the board wraps a long name rather than cutting it. */}
            <Text style={{ ...theme.typeV2.cardTitle, color: theme.hero.on }}>{exam.name}</Text>
            <Text
              style={{
                ...theme.typeV2.footnote,
                color: theme.hero.onMuted,
                marginTop: 2,
              }}>
              {date ? formatFullDate(date) : exam.date}
            </Text>
            <Text
              style={{
                ...theme.typeV2.footnote,
                color: theme.hero.on,
                marginTop: 8,
              }}>
              {paceLine}
            </Text>
          </View>
        </View>

        {missingMaterial ? (
          <Button
            variant="onHero"
            shadow="none"
            label="Carica il programma"
            icon="plan"
            iconSize={18}
            iconStrokeWidth={1.9}
            contentInset={20}
            onPress={() => onAddMaterial?.()}
          />
        ) : focusTopic ? (
          <Button
            variant="onHero"
            shadow="none"
            label={`Studia ${focusTopic.title}`}
            icon="play"
            iconSize={18}
            iconStrokeWidth={1.9}
            contentInset={20}
            onPress={() => onStudy(focusTopic)}
          />
        ) : (
          <Button
            variant="onHeroGhost"
            label="Aggiungi argomenti"
            icon="plus"
            iconSize={18}
            iconStrokeWidth={1.9}
            contentInset={20}
            onPress={onAddTopic}
          />
        )}
      </HeroCard>
    </PressableScale>
  );
}
