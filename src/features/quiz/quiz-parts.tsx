import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeroHeader } from '@/components/ui/hero';
import { IconButton } from '@/components/ui/icon-button';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Text } from '@/components/ui/text';
import { useCountUp } from '@/components/ui/use-count-up';
import { useTheme } from '@/hooks/use-theme';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export type QuizHeaderProps = {
  title: string;
  /** Shown top right, e.g. "2/5". */
  counter?: string;
  /** Question progress bars under the title. */
  progress?: { current: number; total: number };
};

/**
 * Green header with the close button on the left. The quiz is a
 * fullScreenModal, so the native header is off and the X is the only way out
 * in every state of the screen.
 */
export function QuizHeader({ title, counter, progress }: QuizHeaderProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <HeroHeader style={{ paddingTop: insets.top + 9, paddingHorizontal: 20, paddingBottom: 22, gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="close" label="Chiudi" tone="glass" onPress={() => router.back()} />
        {counter ? (
          <Text style={{ ...theme.typeV2.rowTitle, color: theme.hero.on }} accessibilityLabel={counter}>
            {counter}
          </Text>
        ) : null}
      </View>
      <View style={{ gap: 4 }}>
        <Text style={{ ...theme.typeV2.eyebrow, color: theme.hero.onMuted }}>Quiz</Text>
        <Text style={{ ...theme.typeV2.pageTitle, color: theme.hero.on }} numberOfLines={2}>
          {title}
        </Text>
      </View>
      {progress ? (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {Array.from({ length: progress.total }, (_, index) => (
            <View
              key={index}
              style={{
                flex: 1,
                height: 4,
                borderRadius: theme.radius.pill,
                backgroundColor: index <= progress.current ? theme.hero.on : theme.hero.track,
              }}
            />
          ))}
        </View>
      ) : null}
    </HeroHeader>
  );
}

export function ChoiceRow({
  index,
  label,
  selected,
  onPress,
}: {
  index: number;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      android_ripple={{ color: theme.colors.accentMuted }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        borderRadius: theme.radius.base,
        borderWidth: theme.borderWidth.hairline,
        borderColor: selected ? theme.colors.accent : theme.colors.border,
        backgroundColor: selected
          ? theme.colors.accentMuted
          : pressed
            ? theme.colors.muted
            : theme.colors.card,
        padding: theme.spacing.lg,
      })}>
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: theme.radius.pill,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: selected ? theme.colors.accent : theme.colors.muted,
        }}>
        <Text style={{ ...theme.typeV2.metaLabel, color: selected ? theme.hero.on : theme.colors.textMuted }}>
          {LETTERS[index] ?? String(index + 1)}
        </Text>
      </View>
      <Text variant="bodyMedium" tone={selected ? 'accent' : 'default'} style={{ flex: 1 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Mastery ring plus the per-question dots. A component of its own so the
 * ring draw and the count-up start when the result appears, not earlier.
 */
export function QuizResultSummary({
  beforePercent,
  afterPercent,
  answers,
}: {
  beforePercent: number;
  afterPercent: number;
  answers: boolean[];
}) {
  const theme = useTheme();
  const shown = useCountUp(beforePercent, afterPercent, 800, 350);
  const correct = answers.filter(Boolean).length;

  return (
    <View style={{ gap: theme.spacing.xl }}>
      <View style={{ alignItems: 'center', gap: theme.spacing.sm }}>
        <ProgressRing
          value={afterPercent / 100}
          size={132}
          strokeWidth={10}
          durationMs={800}
          delayMs={350}
          label={
            <View style={{ alignItems: 'center' }}>
              <Text style={{ ...theme.typeV2.heroDays, color: theme.colors.text }}>{shown}%</Text>
              <Text style={{ ...theme.typeV2.meta, color: theme.colors.textMuted }}>padronanza</Text>
            </View>
          }
        />
        <Text style={{ ...theme.typeV2.meta, color: theme.colors.textMuted }}>
          Prima era {beforePercent}%
        </Text>
      </View>

      <View style={{ gap: theme.spacing.sm }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ ...theme.typeV2.sectionLabel, color: theme.colors.textMuted }}>LE TUE RISPOSTE</Text>
          <Text style={{ ...theme.typeV2.rowTitle, color: theme.colors.text }}>
            {correct} su {answers.length}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {answers.map((ok, index) => (
            <View
              key={index}
              accessible
              accessibilityLabel={`Domanda ${index + 1}: ${ok ? 'corretta' : 'sbagliata'}`}
              style={{
                width: 34,
                height: 34,
                borderRadius: theme.radius.pill,
                alignItems: 'center',
                justifyContent: 'center',
                // Warm, not red: a wrong answer is a prompt to review, not a failure.
                backgroundColor: ok ? theme.colors.accentMuted : theme.colors.warmMuted,
              }}>
              <Text
                style={{ ...theme.typeV2.metaLabel, color: ok ? theme.colors.accent : theme.colors.warm }}>
                {index + 1}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
