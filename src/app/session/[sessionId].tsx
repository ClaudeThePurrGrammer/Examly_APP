import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AureyMarkdown } from '@/features/aurey/aurey-markdown';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FadeIn } from '@/components/ui/fade-in';
import { hapticFor } from '@/components/ui/haptics';
import { Icon } from '@/components/ui/icon';
import { LoadingState } from '@/components/ui/loading-state';
import { SuccessCheck } from '@/components/ui/success-check';
import { DateField } from '@/components/ui/date-field';
import { Text } from '@/components/ui/text';
import { Timer } from '@/components/ui/timer';
import { AureyMark } from '@/components/ui/aurey-mark';
import { useAureyContext } from '@/features/aurey/aurey-context';
import { requestAureySessionClosing } from '@/features/aurey/aurey-session';
import { AureySessionPanel } from '@/features/aurey/aurey-session-panel';
import { SESSION_DONE } from '@/constants/copy';
import { SessionSummary } from '@/features/session/session-summary';
import { useCountdown } from '@/features/session/use-countdown';
import { useTheme } from '@/hooks/use-theme';
import { getPauseTimerForAurey } from '@/services/session-settings.service';
import { getCourses, getExams } from '@/services/semester.service';
import {
  completeSession,
  getSessionById,
  rescheduleSession,
  skipSession,
  type RescheduleResult,
} from '@/services/sessions.service';
import { getTopics, setTopicMastery } from '@/services/topics.service';
import type { ISODate, MasteryLevel, StudySession, Topic } from '@/types';
import { formatDuration, toDisplayDate } from '@/utils/date';

type Screen =
  | 'loading'
  | 'error'
  | 'not-found'
  | 'moved'
  | 'focus'
  | 'rating'
  | 'summary'
  | 'rescheduled';

const RATINGS: { value: 1 | 2 | 3 | 4 | 5; label: string }[] = [
  { value: 1, label: '1' },
  { value: 2, label: '2' },
  { value: 3, label: '3' },
  { value: 4, label: '4' },
  { value: 5, label: '5' },
];

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export default function StudySessionScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [view, setView] = useState<Screen>('loading');
  const [session, setSession] = useState<StudySession | null>(null);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [courseLabel, setCourseLabel] = useState('Sessione di studio');
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5 | null>(null);
  const [masteryBefore, setMasteryBefore] = useState(0);
  const [studiedSeconds, setStudiedSeconds] = useState(0);
  const [reschedule, setReschedule] = useState<RescheduleResult | null>(null);
  const [closingMessage, setClosingMessage] = useState<string | null>(null);

  const [editSheetOpen, setEditSheetOpen] = useState(false);
  const [editDate, setEditDate] = useState<ISODate | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  // Aurey's "linguetta": closed by default, and whether opening it pauses
  // the timer is the student's own choice (Impostazioni → Sessioni di
  // studio), default off — see docs on `useCountdown` for why pausing is
  // safe to do at any moment without losing precision.
  const [panelOpen, setPanelOpen] = useState(false);
  const [pauseForAurey, setPauseForAurey] = useState(false);
  const [pausedByPanel, setPausedByPanel] = useState(false);

  const screenContext = { screen: 'sessione', sessionId };
  const aureyContext = useAureyContext(screenContext);

  useEffect(() => {
    getPauseTimerForAurey().then(setPauseForAurey);
  }, []);

  // Load once per session id — not on refocus, so pausing to check something
  // else in the app never resets a running timer.
  const load = useCallback(async () => {
    setView('loading');
    try {
      const [found, topics, exams, courses] = await Promise.all([
        getSessionById(sessionId),
        getTopics(),
        getExams(),
        getCourses(),
      ]);

      if (!found) {
        setView('not-found');
        return;
      }

      const foundTopic = topics.find((candidate) => candidate.id === found.topicId) ?? null;
      const foundExam = exams.find((candidate) => candidate.id === found.examId) ?? null;
      const foundCourse = foundExam
        ? (courses.find((candidate) => candidate.id === foundExam.courseId) ?? null)
        : null;

      setSession(found);
      setTopic(foundTopic);
      setCourseLabel(foundCourse?.name ?? foundExam?.name ?? 'Sessione di studio');
      setEditDate(found.date);

      if (found.status === 'skipped') setView('moved');
      else if (found.status === 'done') setView('rating'); // already answered elsewhere; shown read-only below
      else setView('focus');
    } catch {
      setView('error');
    }
  }, [sessionId]);

  useEffect(() => {
    load();
  }, [load]);

  const totalSeconds = Math.max((session?.durationMinutes ?? 0) * 60, 1);
  const countdown = useCountdown(totalSeconds);

  // Re-sync the countdown once the real session duration is known.
  useEffect(() => {
    if (session) countdown.reset(session.durationMinutes * 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id]);

  const togglePanel = () => {
    if (!panelOpen) {
      if (pauseForAurey && countdown.running) {
        setPausedByPanel(true);
        countdown.toggle();
      }
      setPanelOpen(true);
    } else {
      if (pausedByPanel && !countdown.running) {
        countdown.toggle();
      }
      setPausedByPanel(false);
      setPanelOpen(false);
    }
  };

  const handleExit = () => {
    Alert.alert(
      'Uscire dalla sessione?',
      'Verrà considerata saltata: il piano si aggiorna da solo, spostandola al prossimo momento utile.',
      [
        { text: 'Continua a studiare', style: 'cancel' },
        {
          text: 'Esci',
          style: 'destructive',
          onPress: async () => {
            if (!session) {
              router.back();
              return;
            }
            const result = await skipSession(session.id);
            if (result) {
              setReschedule(result);
              setView('rescheduled');
            } else {
              router.back();
            }
          },
        },
      ],
    );
  };

  const handleComplete = () => {
    // Freeze how long was actually spent, before the timer view unmounts:
    // completing early must not report the full planned duration.
    const planned = (session?.durationMinutes ?? 0) * 60;
    setStudiedSeconds(Math.max(0, planned - countdown.remainingSeconds));

    setView('rating');
    void hapticFor('completed');

    // Aurey's one self-initiated message — never during the timer, only
    // here, and it never blocks the transition to the rating view: it just
    // fills in above the rating once (if) it's ready.
    if (session && topic) {
      requestAureySessionClosing(
        { sessionId: session.id },
        aureyContext,
        { topicTitle: topic.title, durationMinutes: session.durationMinutes },
      ).then((message) => {
        if (message) setClosingMessage(message.content);
      });
    }
  };

  const handleFinishRating = async () => {
    // Snapshot the mastery *before* completing, so the summary can count
    // from the old value to the new one.
    setMasteryBefore(topic ? Math.round((topic.mastery / 4) * 100) : 0);

    if (session && session.status !== 'done') {
      await completeSession(session.id, rating ?? undefined);
    } else if (session && rating) {
      // The session was already done — reopening it and rating again used to
      // update the summary on screen while writing nothing, so the value
      // silently reverted on the next load. The rating is the student's
      // self-report either way, so it gets written either way.
      await setTopicMastery(session.topicId, (rating - 1) as MasteryLevel);
    }
    if (rating && topic) {
      // `completeSession` writes the rating straight onto the topic's
      // mastery (rating 1–5 → level 0–4); mirror it locally for the summary.
      setTopic({ ...topic, mastery: (rating - 1) as MasteryLevel });
    }
    setView('summary');
  };

  const handleMasteryUpdated = (mastery: MasteryLevel) => {
    if (topic) setTopic({ ...topic, mastery });
  };

  const submitReschedule = async () => {
    if (!reschedule) return;
    if (!editDate) {
      setEditError('Scegli la nuova data.');
      return;
    }
    await rescheduleSession(reschedule.session.id, editDate);
    setReschedule({
      ...reschedule,
      to: editDate,
      session: { ...reschedule.session, date: editDate },
    });
    setEditError(null);
    setEditSheetOpen(false);
  };

  if (view === 'loading') {
    return <LoadingState label="Preparo la sessione…" />;
  }

  if (view === 'error') {
    return <ErrorState onRetry={load} />;
  }

  if (view === 'not-found') {
    return (
      <EmptyState
        title="Sessione non trovata"
        description="Potrebbe essere stata rimossa."
        actionLabel="Torna indietro"
        actionIcon="chevron-left"
        onAction={() => router.back()}
      />
    );
  }

  if (view === 'moved') {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: theme.colors.background,
          padding: theme.spacing.xl,
          gap: theme.spacing.md,
          justifyContent: 'center',
        }}>
        <Text variant="heading">Questa sessione è stata spostata</Text>
        <Text variant="body" tone="muted">
          Trovi la versione aggiornata nel piano o nel calendario.
        </Text>
        <Button label="Torna indietro" onPress={() => router.back()} />
      </View>
    );
  }

  if (view === 'rescheduled' && reschedule) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: theme.colors.background,
          padding: theme.spacing.xl,
          paddingBottom: theme.spacing.xl + insets.bottom,
          gap: theme.spacing.lg,
          justifyContent: 'center',
        }}>
        {/* Warm, not accent: a skipped-and-rescheduled session is the third
            meaning the terracotta family is reserved for. */}
        <Icon name="plan" size={28} color={theme.colors.warm} />
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="title">Piano aggiornato</Text>
          <Text variant="body" tone="muted">
            La sessione saltata — {session?.title} — è stata spostata a{' '}
            {toDisplayDate(reschedule.to)}.
          </Text>
        </View>

        <View style={{ gap: theme.spacing.md }}>
          <Button label="Va bene" onPress={() => router.back()} />
          <Button
            label="Modifica piano"
            variant="secondary"
            onPress={() => {
              setEditDate(reschedule.to);
              setEditSheetOpen(true);
            }}
          />
        </View>

        <BottomSheet
          visible={editSheetOpen}
          onClose={() => setEditSheetOpen(false)}
          title="Sposta la sessione">
          <DateField
            label="Nuova data"
            value={editDate}
            onChange={(picked) => {
              setEditDate(picked);
              setEditError(null);
            }}
            accessibilityLabel="Scegli la nuova data della sessione"
            error={editError}
          />
          <Button label="Salva" onPress={submitReschedule} />
        </BottomSheet>
      </View>
    );
  }

  // view === 'focus' | 'rating', session/topic guaranteed loaded past this point.
  const alreadyDone = session?.status === 'done' && view === 'rating' && rating === null;

  if (view === 'focus') {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        {panelOpen ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.sm,
              paddingHorizontal: theme.spacing.xl,
              paddingTop: insets.top + theme.spacing.md,
              paddingBottom: theme.spacing.md,
            }}>
            <Icon
              name={countdown.running ? 'play' : 'pause'}
              size={14}
              color={theme.colors.accent}
            />
            <Text variant="bodyMedium" numberOfLines={1} style={{ flex: 1 }}>
              {session?.title}
            </Text>
            <Text variant="bodyMedium" tone="muted">
              {formatClock(countdown.remainingSeconds)}
            </Text>
          </View>
        ) : (
          <FadeIn
            style={{
              flex: 1,
              padding: theme.spacing.xl,
              gap: theme.spacing.xl,
            }}>
            <View style={{ gap: theme.spacing.xs, alignItems: 'center', paddingTop: insets.top }}>
              <Text variant="label" tone="accent" style={{ textTransform: 'uppercase' }}>
                {courseLabel}
              </Text>
              <Text variant="title" style={{ textAlign: 'center' }}>
                {session?.title}
              </Text>
              <Text variant="caption" tone="muted">
                {formatDuration(session?.durationMinutes ?? 0)}
              </Text>
            </View>

            <View
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.spacing.md }}>
              <Timer totalSeconds={totalSeconds} remainingSeconds={countdown.remainingSeconds} />
              {countdown.remainingSeconds === 0 ? (
                <Text variant="caption" tone="muted">
                  Tempo scaduto — quando vuoi, segna la sessione come completata.
                </Text>
              ) : null}
            </View>

            <View style={{ gap: theme.spacing.md }}>
              <Button
                label={countdown.running ? 'Pausa' : 'Riprendi'}
                variant="secondary"
                icon={countdown.running ? 'pause' : 'play'}
                onPress={countdown.toggle}
              />
              <Button label="Completa" icon="check" onPress={handleComplete} />
              <Text
                onPress={handleExit}
                accessibilityRole="button"
                variant="caption"
                tone="subtle"
                style={{ textAlign: 'center', paddingTop: theme.spacing.xs }}>
                Esci
              </Text>
            </View>
          </FadeIn>
        )}

        <AureySessionPanel
          open={panelOpen}
          onToggle={togglePanel}
          scope={{ sessionId }}
          screenContext={screenContext}
          topic={topic}
          onMasteryUpdated={handleMasteryUpdated}
          bottomInset={insets.bottom}
        />
      </View>
    );
  }

  if (view === 'summary') {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: theme.colors.background,
          padding: theme.spacing.xl,
          paddingBottom: theme.spacing.xl + insets.bottom,
        }}>
        <SessionSummary
          minutes={Math.max(1, Math.round(studiedSeconds / 60))}
          topicTitle={topic?.title ?? null}
          masteryBefore={masteryBefore}
          masteryAfter={topic ? Math.round((topic.mastery / 4) * 100) : masteryBefore}
          rated={rating !== null}
          onDone={() => router.back()}
          onQuiz={
            topic
              ? () => router.replace({ pathname: '/quiz/[topicId]', params: { topicId: topic.id } })
              : undefined
          }
        />
      </View>
    );
  }

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.colors.background,
        padding: theme.spacing.xl,
        paddingBottom: theme.spacing.xl + insets.bottom,
      }}>
      <FadeIn style={{ flex: 1, gap: theme.spacing.xl, justifyContent: 'center' }}>
        <View style={{ alignItems: 'center', gap: theme.spacing.sm }}>
          <SuccessCheck />
          <Text variant="title">{SESSION_DONE.title}</Text>
          <Text variant="body" tone="muted" style={{ textAlign: 'center' }}>
            {session?.title} · {courseLabel}
          </Text>
          {topic ? (
            <Text
              onPress={() =>
                router.push({ pathname: '/topic/[topicId]', params: { topicId: topic.id } })
              }
              accessibilityRole="button"
              variant="caption"
              tone="accent">
              Vedi argomento
            </Text>
          ) : null}
        </View>

        {closingMessage ? (
          <View
            style={{
              gap: theme.spacing.sm,
              padding: theme.spacing.lg,
              borderRadius: theme.radius.card,
              borderWidth: theme.borderWidth.hairline,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.card,
            }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
              <AureyMark size={18} />
              <Text variant="bodyMedium">Aurey</Text>
            </View>
            <AureyMarkdown content={closingMessage} />
          </View>
        ) : null}

        {alreadyDone ? null : (
          <View style={{ gap: theme.spacing.md }}>
            <Text variant="label" tone="muted" style={{ textAlign: 'center' }}>
              QUANTO TI SENTI SICURO? (FACOLTATIVO)
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: theme.spacing.sm }}>
              {RATINGS.map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  selected={rating === option.value}
                  onPress={() => {
                    setRating(rating === option.value ? null : option.value);
                    void hapticFor('selection');
                  }}
                />
              ))}
            </View>
            <Text variant="caption" tone="subtle" style={{ textAlign: 'center' }}>
              1 = per niente sicuro · 5 = molto sicuro
            </Text>
          </View>
        )}

        <Button label="Fatto" onPress={handleFinishRating} />
      </FadeIn>
    </View>
  );
}
