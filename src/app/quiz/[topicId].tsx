import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { FadeIn } from '@/components/ui/fade-in';
import { hapticFor } from '@/components/ui/haptics';
import { LoadingState } from '@/components/ui/loading-state';
import { SceneState } from '@/components/ui/scene-state';
import { Text } from '@/components/ui/text';
import { ChoiceRow, QuizHeader, QuizResultSummary } from '@/features/quiz/quiz-parts';
import { useTheme } from '@/hooks/use-theme';
import { getAIService, type QuizQuestion } from '@/services/AIService';
import { applyQuizResultToMastery } from '@/services/quiz-scoring';
import { getTopics } from '@/services/topics.service';
import type { Topic } from '@/types';

type Screen = 'loading' | 'not-found' | 'ready' | 'generating' | 'error' | 'quiz' | 'result';

const QUESTION_COUNT_OPTIONS = [3, 5, 8];

const toPercent = (mastery: number) => Math.round((mastery / 4) * 100);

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
  // Kept apart from topic.mastery, which is overwritten on finish: the result
  // counts up from this value.
  const [masteryBefore, setMasteryBefore] = useState(0);

  const load = useCallback(async () => {
    setView('loading');
    try {
      const topics = await getTopics();
      const found = topics.find((candidate) => candidate.id === topicId) ?? null;
      setTopic(found);
      setView(found ? 'ready' : 'not-found');
    } catch {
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
      setMasteryBefore(topic.mastery);
      setView('quiz');
    } catch {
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

  // Error and not-found come before the main render, as in the exam detail.
  if (view === 'not-found') return <SceneState kind="notFound" subject="Argomento" closeIcon />;
  if (view === 'error') {
    return <SceneState kind="error" onRetry={topic ? generateQuiz : load} />;
  }

  if (view === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <QuizHeader title="Preparo il quiz…" />
        <LoadingState />
      </View>
    );
  }

  if (!topic) return <SceneState kind="error" onRetry={load} />;

  const footer =
    view === 'quiz' ? (
      <Button
        label={currentIndex + 1 < questions.length ? 'Avanti' : 'Vedi risultato'}
        disabled={selected === null}
        onPress={confirmAnswer}
      />
    ) : view === 'result' ? (
      <View style={{ gap: theme.spacing.md }}>
        <Button label="Rifai il quiz" variant="secondary" onPress={generateQuiz} />
        <Button label="Fatto" onPress={() => router.back()} />
      </View>
    ) : view === 'ready' ? (
      <Button label="Genera quiz" icon="sparkle" onPress={generateQuiz} />
    ) : null;

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <QuizHeader
        title={view === 'result' ? 'Quiz completato' : topic.title}
        counter={view === 'quiz' ? `${currentIndex + 1}/${questions.length}` : undefined}
        progress={view === 'quiz' ? { current: currentIndex, total: questions.length } : undefined}
      />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, padding: 20, paddingTop: 24, gap: theme.spacing.xl }}>
        {view === 'ready' || view === 'generating' ? (
          <FadeIn style={{ gap: theme.spacing.xl }}>
            <Text style={{ ...theme.typeV2.body, color: theme.colors.textMuted }}>
              Preparazione attuale: {toPercent(topic.mastery)}%. Il risultato del quiz aggiornerà questa
              percentuale.
            </Text>
            {view === 'generating' ? (
              <LoadingState label="Genero le domande…" fill={false} />
            ) : (
              <View style={{ gap: theme.spacing.sm }}>
                <Text style={{ ...theme.typeV2.sectionLabel, color: theme.colors.textMuted }}>
                  QUANTE DOMANDE
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
                  {QUESTION_COUNT_OPTIONS.map((option) => (
                    <Chip
                      key={option}
                      label={String(option)}
                      selected={questionCount === option}
                      onPress={() => setQuestionCount(option)}
                    />
                  ))}
                  <Text style={{ ...theme.typeV2.meta, color: theme.colors.textMuted }}>domande</Text>
                </View>
              </View>
            )}
          </FadeIn>
        ) : null}

        {/* key restarts the entrance for each question; the header stays outside
            so the two FadeIns never nest. */}
        {view === 'quiz' && currentQuestion ? (
          <FadeIn key={currentIndex} style={{ gap: theme.spacing.xl }}>
            <View style={{ gap: theme.spacing.sm }}>
              <Text style={{ ...theme.typeV2.sectionLabel, color: theme.colors.accent }}>
                DOMANDA {currentIndex + 1} DI {questions.length}
              </Text>
              <Text style={{ ...theme.typeV2.cardTitle, color: theme.colors.text }}>
                {currentQuestion.prompt}
              </Text>
            </View>
            <View accessibilityRole="radiogroup" style={{ gap: theme.spacing.sm }}>
              {currentQuestion.choices.map((choice, index) => (
                <ChoiceRow
                  key={index}
                  index={index}
                  label={choice}
                  selected={selected === index}
                  onPress={() => {
                    setSelected(index);
                    void hapticFor('selection');
                  }}
                />
              ))}
            </View>
          </FadeIn>
        ) : null}

        {view === 'result' ? (
          <FadeIn style={{ gap: theme.spacing.xl }}>
            <Text style={{ ...theme.typeV2.body, color: theme.colors.textMuted, textAlign: 'center' }}>
              {answers.filter(Boolean).length} risposte corrette su {answers.length}. La preparazione su{' '}
              {topic.title} è ora {toPercent(topic.mastery)}%.
            </Text>
            <QuizResultSummary
              beforePercent={toPercent(masteryBefore)}
              afterPercent={toPercent(topic.mastery)}
              answers={answers}
            />
          </FadeIn>
        ) : null}
      </ScrollView>

      {footer ? (
        <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 + insets.bottom }}>
          {footer}
        </View>
      ) : null}
    </View>
  );
}
