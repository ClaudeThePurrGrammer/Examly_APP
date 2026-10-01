import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { Icon } from '@/components/ui/icon';
import { LoadingState } from '@/components/ui/loading-state';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Text } from '@/components/ui/text';
import { getAIService, type QuizQuestion } from '@/services/AIService';
import { applyQuizResultToMastery } from '@/services/quiz-scoring';
import type { MasteryLevel, Topic } from '@/types';
import { useTheme } from '@/hooks/use-theme';

export type AureySessionQuizProps = {
  topic: Topic;
  questionCount?: number;
  onClose: () => void;
  onMasteryUpdated?: (mastery: MasteryLevel) => void;
};

type State = 'loading' | 'quiz' | 'result' | 'error';

/**
 * "Fammi 3 domande" from inside a study session — the same `generateQuiz`
 * and the same `applyQuizResultToMastery` the dedicated `/quiz/[topicId]`
 * screen uses (`services/quiz-scoring.ts`), just embedded in the Aurey
 * panel instead of its own full screen.
 */
export function AureySessionQuiz({ topic, questionCount = 3, onClose, onMasteryUpdated }: AureySessionQuizProps) {
  const theme = useTheme();
  const [state, setState] = useState<State>('loading');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [newMasteryPercent, setNewMasteryPercent] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadQuestions = useCallback(() => {
    setState('loading');
    getAIService()
      .generateQuiz(topic, questionCount)
      .then((generated) => {
        setQuestions(generated);
        setIndex(0);
        setSelected(null);
        setAnswers([]);
        setState('quiz');
      })
      .catch((error) => {
        setErrorMessage(
          error instanceof Error ? error.message : 'Non sono riuscita a preparare le domande.',
        );
        setState('error');
      });
  }, [topic, questionCount]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const current = questions[index];

  const confirm = async () => {
    if (selected === null || !current) return;
    const isCorrect = selected === current.correctChoiceIndex;
    const nextAnswers = [...answers, isCorrect];
    setAnswers(nextAnswers);

    if (index + 1 < questions.length) {
      setIndex(index + 1);
      setSelected(null);
      return;
    }

    const correctCount = nextAnswers.filter(Boolean).length;
    const mastery: MasteryLevel = await applyQuizResultToMastery(topic.id, correctCount, nextAnswers.length);
    setNewMasteryPercent(Math.round((mastery / 4) * 100));
    onMasteryUpdated?.(mastery);
    setState('result');
  };

  return (
    <View style={{ flex: 1, padding: theme.spacing.lg, gap: theme.spacing.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Torna alla chat"
          onPress={onClose}
          style={{ padding: theme.spacing.xs }}>
          <Icon name="chevron-left" size={20} color={theme.colors.textSubtle} />
        </PressableScale>
        <Text variant="bodyMedium" style={{ flex: 1 }}>
          Domande su {topic.title}
        </Text>
      </View>

      {state === 'loading' ? <LoadingState label="Preparo le domande…" fill={false} /> : null}

      {state === 'error' ? (
        <ErrorState
          title="Non sono riuscita a preparare le domande"
          description={errorMessage ?? undefined}
          onRetry={loadQuestions}
        />
      ) : null}

      {state === 'quiz' && current ? (
        <View style={{ flex: 1, gap: theme.spacing.lg }}>
          <Text variant="label" tone="accent">
            DOMANDA {index + 1} DI {questions.length}
          </Text>
          <Text variant="heading">{current.prompt}</Text>

          <View style={{ gap: theme.spacing.sm }}>
            {current.choices.map((choice, choiceIndex) => (
              <PressableScale
                key={choiceIndex}
                onPress={() => setSelected(choiceIndex)}
                accessibilityRole="radio"
                accessibilityState={{ selected: selected === choiceIndex }}
                style={{
                  borderRadius: theme.radius.base,
                  borderWidth: theme.borderWidth.hairline,
                  borderColor: selected === choiceIndex ? theme.colors.accent : theme.colors.border,
                  backgroundColor: selected === choiceIndex ? theme.colors.accentMuted : theme.colors.card,
                  padding: theme.spacing.md,
                }}>
                <Text variant="bodyMedium" tone={selected === choiceIndex ? 'accent' : 'default'}>
                  {choice}
                </Text>
              </PressableScale>
            ))}
          </View>

          <View style={{ flex: 1 }} />

          <Button
            label={index + 1 < questions.length ? 'Avanti' : 'Vedi risultato'}
            disabled={selected === null}
            onPress={confirm}
          />
        </View>
      ) : null}

      {state === 'result' ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.spacing.lg }}>
          <ProgressRing value={newMasteryPercent / 100} size={88} strokeWidth={8} />
          <Text variant="body" tone="muted" style={{ textAlign: 'center' }}>
            {answers.filter(Boolean).length} risposte corrette su {answers.length}. Padronanza su{' '}
            {topic.title} ora al {newMasteryPercent}%.
          </Text>
          <Button label="Torna alla chat" onPress={onClose} />
        </View>
      ) : null}
    </View>
  );
}
