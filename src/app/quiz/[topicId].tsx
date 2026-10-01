import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FadeIn } from '@/components/ui/fade-in';
import { hapticFor } from '@/components/ui/haptics';
import { LoadingState } from '@/components/ui/loading-state';
import { ProgressRing } from '@/components/ui/progress-ring';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { getAIService, type QuizQuestion } from '@/services/AIService';
import { applyQuizResultToMastery } from '@/services/quiz-scoring';
import { getTopics } from '@/services/topics.service';
import type { Topic } from '@/types';

type Screen = 'loading' | 'not-found' | 'ready' | 'generating' | 'error' | 'quiz' | 'result';

const QUESTION_COUNT_OPTIONS = [3, 5, 8];

export default function QuizScreen() {
  const { topicId } = useLocalSearchParams<{ topicId: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [view, setView] = useState<Screen>('loading');
  const [topic, setTopic] = useState<Topic | null>(null);
  const [questionCount, setQuestionCount] = useState(5);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setView('loading');
    try {
      const topics = await getTopics();
      const found = topics.find((candidate) => candidate.id === topicId) ?? null;
      setTopic(found);
      setView(found ? 'ready' : 'not-found');
    } catch {
      setErrorMessage('Non sono riuscito a caricare l’argomento.');
      setView('error');
    }
  }, [topicId]);

  useEffect(() => {
    load();
  }, [load]);

  const generateQuiz = async () => {
    if (!topic) return;
    setView('generating');
    try {
      const generated = await getAIService().generateQuiz(topic, questionCount);
      setQuestions(generated);
      setCurrentIndex(0);
      setSelected(null);
      setAnswers([]);
      setView('quiz');
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Assistente non disponibile al momento: riprova tra poco.',
      );
      setView('error');
    }
  };

  const currentQuestion = questions[currentIndex];

  const confirmAnswer = () => {
    if (selected === null || !currentQuestion) return;
    const isCorrect = selected === currentQuestion.correctChoiceIndex;
    const nextAnswers = [...answers, isCorrect];
    setAnswers(nextAnswers);

    if (currentIndex + 1 < questions.length) {
      setCurrentIndex(currentIndex + 1);
      setSelected(null);
    } else {
      finishQuiz(nextAnswers);
    }
  };

  const finishQuiz = async (finalAnswers: boolean[]) => {
    if (!topic) return;
    const correctCount = finalAnswers.filter(Boolean).length;
    const newMastery = await applyQuizResultToMastery(topic.id, correctCount, finalAnswers.length);
    setTopic({ ...topic, mastery: newMastery });
    setView('result');
    void hapticFor('completed');
  };

  if (view === 'loading') {
    return <LoadingState label="Preparo il quiz…" />;
  }

  if (view === 'not-found') {
    return (
      <EmptyState
        title="Argomento non trovato"
        description="Potrebbe essere stato rimosso."
        actionLabel="Torna indietro"
        actionIcon="chevron-left"
        onAction={() => router.back()}
      />
    );
  }

  if (view === 'error') {
    return (
      <ErrorState
        title="Il quiz non è disponibile"
        description={errorMessage ?? 'Verifica la connessione o riprova tra poco.'}
        onRetry={topic ? generateQuiz : load}
      />
    );
  }

  if (!topic) {
    return <ErrorState onRetry={load} />;
  }

  return (
    <>
      {/* No per-screen title override: the route is titled "Quiz" and the
          body names the topic, so the topic appears once, not twice. */}
      <View
        style={{
          flex: 1,
          backgroundColor: theme.colors.background,
          padding: theme.spacing.xl,
          paddingBottom: theme.spacing.xl + insets.bottom,
        }}>
        {view === 'ready' || view === 'generating' ? (
          <FadeIn style={{ flex: 1, justifyContent: 'center', gap: theme.spacing.xl }}>
            <View style={{ alignItems: 'center', gap: theme.spacing.sm }}>
              <Text variant="title" style={{ textAlign: 'center' }}>
                Quiz su {topic.title}
              </Text>
              <Text variant="body" tone="muted" style={{ textAlign: 'center' }}>
                Preparazione attuale: {Math.round((topic.mastery / 4) * 100)}%. Il risultato del
                quiz aggiornerà questa percentuale.
              </Text>
            </View>

            {view === 'generating' ? (
              <LoadingState label="Genero le domande…" fill={false} />
            ) : (
              <>
                <View style={{ gap: theme.spacing.sm }}>
                  <Text variant="label" tone="muted" style={{ textAlign: 'center' }}>
                    QUANTE DOMANDE
                  </Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'center', gap: theme.spacing.sm }}>
                    {QUESTION_COUNT_OPTIONS.map((option) => (
                      <Chip
                        key={option}
                        label={String(option)}
                        selected={questionCount === option}
                        onPress={() => setQuestionCount(option)}
                      />
                    ))}
                  </View>
                </View>
                <Button label="Genera quiz" icon="sparkle" onPress={generateQuiz} />
              </>
            )}
          </FadeIn>
        ) : null}

        {view === 'quiz' && currentQuestion ? (
          <FadeIn style={{ flex: 1, gap: theme.spacing.xl }}>
            <View style={{ gap: theme.spacing.xs }}>
              <Text variant="label" tone="accent">
                DOMANDA {currentIndex + 1} DI {questions.length}
              </Text>
              <Text variant="heading">{currentQuestion.prompt}</Text>
            </View>

            <View style={{ gap: theme.spacing.sm }}>
              {currentQuestion.choices.map((choice, index) => (
                <ChoiceRow
                  key={index}
                  label={choice}
                  selected={selected === index}
                  onPress={() => {
                    setSelected(index);
                    void hapticFor('selection');
                  }}
                />
              ))}
            </View>

            <View style={{ flex: 1 }} />

            <Button
              label={currentIndex + 1 < questions.length ? 'Avanti' : 'Vedi risultato'}
              disabled={selected === null}
              onPress={confirmAnswer}
            />
          </FadeIn>
        ) : null}

        {view === 'result' ? (
          <FadeIn style={{ flex: 1, justifyContent: 'center', gap: theme.spacing.xl }}>
            <View style={{ alignItems: 'center', gap: theme.spacing.md }}>
              <ProgressRing value={topic.mastery / 4} />
              <Text variant="title">Quiz completato</Text>
              <Text variant="body" tone="muted" style={{ textAlign: 'center' }}>
                {answers.filter(Boolean).length} risposte corrette su {answers.length}. La
                preparazione su {topic.title} è ora {Math.round((topic.mastery / 4) * 100)}%.
              </Text>
              <Badge label={topic.title} tone="accent" />
            </View>
            <View style={{ gap: theme.spacing.md }}>
              <Button label="Rifai il quiz" variant="secondary" onPress={generateQuiz} />
              <Button label="Fatto" onPress={() => router.back()} />
            </View>
          </FadeIn>
        ) : null}
      </View>
    </>
  );
}

function ChoiceRow({
  label,
  selected,
  onPress,
}: {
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
        borderRadius: theme.radius.base,
        borderWidth: theme.borderWidth.hairline,
        borderColor: selected ? theme.colors.accent : theme.colors.border,
        backgroundColor: selected ? theme.colors.accentMuted : pressed ? theme.colors.muted : theme.colors.card,
        padding: theme.spacing.lg,
      })}>
      <Text variant="bodyMedium" tone={selected ? 'accent' : 'default'}>
        {label}
      </Text>
    </Pressable>
  );
}
