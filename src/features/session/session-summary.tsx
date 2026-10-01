import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { FadeIn } from '@/components/ui/fade-in';
import { Stat } from '@/components/ui/stat';
import { SuccessCheck } from '@/components/ui/success-check';
import { Text } from '@/components/ui/text';
import { useCountUp } from '@/components/ui/use-count-up';
import { SESSION_DONE, SESSION_NO_RATING, STAT_LABEL, masteryDelta } from '@/constants/copy';
import { useTheme } from '@/hooks/use-theme';
import { formatDuration } from '@/utils/date';

export type SessionSummaryProps = {
  /** Minutes actually spent, counted off the timer — not the planned length. */
  minutes: number;
  topicTitle: string | null;
  /** Mastery before and after, 0–100. Equal when the rating was skipped. */
  masteryBefore: number;
  masteryAfter: number;
  /** False when the student skipped the confidence rating. */
  rated: boolean;
  onDone: () => void;
  /**
   * Takes the quiz on the topic just reviewed. Present because this screen
   * says the padronanza only moves with a quiz — saying that with no way to
   * do it left the flow at a dead end.
   */
  onQuiz?: () => void;
};

/**
 * The one screen in Examly that takes a beat to mark something: what you
 * studied, for how long, and where the padronanza landed — the number
 * counting from the old value to the new one so the *change* is the thing
 * you see, not the figure.
 *
 * Deliberately restrained: under a second, no confetti, and nothing that
 * blocks the way out. The success haptic already fired when the timer was
 * stopped, so this screen doesn't buzz again.
 */
export function SessionSummary({
  minutes,
  topicTitle,
  masteryBefore,
  masteryAfter,
  rated,
  onDone,
  onQuiz,
}: SessionSummaryProps) {
  const theme = useTheme();
  const shownMastery = useCountUp(masteryBefore, masteryAfter);

  return (
    <FadeIn style={{ flex: 1, gap: theme.spacing.xl, justifyContent: 'center' }}>
      <View style={{ alignItems: 'center', gap: theme.spacing.md }}>
        <SuccessCheck />
        <Text variant="title">{SESSION_DONE.title}</Text>
        {topicTitle ? (
          <Text variant="body" tone="muted" style={{ textAlign: 'center' }}>
            Hai ripassato {topicTitle}.
          </Text>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: theme.spacing['2xl'] }}>
        <Stat
          value={formatDuration(minutes)}
          label={STAT_LABEL.planMinutes}
          tone="neutral"
          size="lg"
          align="center"
        />
        <Stat
          value={`${shownMastery}%`}
          label={STAT_LABEL.mastery}
          tone={masteryAfter > masteryBefore ? 'accent' : 'neutral'}
          size="lg"
          align="center"
        />
      </View>

      <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
        {rated ? masteryDelta(masteryBefore, masteryAfter) : SESSION_NO_RATING}
      </Text>

      <View style={{ gap: theme.spacing.md }}>
        {onQuiz ? (
          <Button label="Fai il quiz" icon="check" variant="secondary" onPress={onQuiz} />
        ) : null}
        <Button label="Fatto" onPress={onDone} />
      </View>
    </FadeIn>
  );
}
