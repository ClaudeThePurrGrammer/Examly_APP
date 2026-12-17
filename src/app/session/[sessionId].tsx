import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { ConfirmSheet } from '@/components/ui/confirm-sheet';
import { SceneState } from '@/components/ui/scene-state';
import { hapticFor } from '@/components/ui/haptics';
import { DateField } from '@/components/ui/date-field';
import { useAureyContext } from '@/features/aurey/aurey-context';
import { requestAureySessionClosing } from '@/features/aurey/aurey-session';
import { AureySessionPanel } from '@/features/aurey/aurey-session-panel';
import { SessionMoved, SessionRating, SessionRecap } from '@/features/session/session-done';
import { SessionFocus, SessionLoading } from '@/features/session/session-focus';
import { useCountdown } from '@/features/session/use-countdown';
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

type Screen = 'loading' | 'error' | 'not-found' | 'moved' | 'focus' | 'rating' | 'summary' | 'rescheduled';

export default function StudySessionScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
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
  const [exitOpen, setExitOpen] = useState(false);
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
      else if (found.status === 'done')
        setView('rating'); // already answered elsewhere; shown read-only below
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

  const confirmExit = async () => {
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
  };

  // Opens the in-app confirmation sheet (the system Alert did not match the design).
  const handleExit = () => setExitOpen(true);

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
      requestAureySessionClosing({ sessionId: session.id }, aureyContext, {
        topicTitle: topic.title,
        durationMinutes: session.durationMinutes,
      }).then((message) => {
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

  if (view === 'loading') return <SessionLoading />;

  if (view === 'error') return <SceneState kind="error" onRetry={load} />;

  if (view === 'not-found') return <SceneState kind="notFound" subject="Sessione" feminine />;

  if (view === 'moved') {
    return (
      <SceneState
        kind="empty"
        icon="plan"
        title="Questa sessione è stata spostata"
        description="Trovi la versione aggiornata nel piano o nel calendario."
        actionLabel="Torna indietro"
        onAction={() => router.back()}
      />
    );
  }

  if (view === 'rescheduled' && reschedule) {
    return (
      <>
        <SessionMoved
          title={session?.title ?? ''}
          movedTo={toDisplayDate(reschedule.to)}
          onOk={() => router.back()}
          onEdit={() => {
            setEditDate(reschedule.to);
            setEditSheetOpen(true);
          }}
        />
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
      </>
    );
  }

  // view === 'focus' | 'rating' | 'summary', session/topic guaranteed loaded past this point.
  const alreadyDone = session?.status === 'done' && view === 'rating' && rating === null;
  const masteryPercent = topic ? Math.round((topic.mastery / 4) * 100) : 0;

  if (view === 'focus') {
    return (
      <>
        <SessionFocus
          courseLabel={courseLabel}
          title={session?.title ?? ''}
          plannedMinutes={session?.durationMinutes ?? 0}
          totalSeconds={totalSeconds}
          remainingSeconds={countdown.remainingSeconds}
          running={countdown.running}
          masteryPercent={masteryPercent}
          compact={panelOpen}
          onToggle={countdown.toggle}
          onComplete={handleComplete}
          onExit={handleExit}
          onAurey={togglePanel}>
          <AureySessionPanel
            open={panelOpen}
            onToggle={togglePanel}
            scope={{ sessionId }}
            screenContext={screenContext}
            topic={topic}
            onMasteryUpdated={handleMasteryUpdated}
            bottomInset={insets.bottom}
          />
        </SessionFocus>
        <ConfirmSheet
          visible={exitOpen}
          onClose={() => setExitOpen(false)}
          title="Uscire dalla sessione?"
          description="Verrà considerata saltata: il piano si aggiorna da solo, spostandola al prossimo momento utile."
          confirmLabel="Esci"
          cancelLabel="Continua a studiare"
          onConfirm={() => void confirmExit()}
        />
      </>
    );
  }

  if (view === 'summary') {
    return (
      <SessionRecap
        formattedMinutes={formatDuration(Math.max(1, Math.round(studiedSeconds / 60)))}
        topicTitle={topic?.title ?? null}
        masteryBefore={masteryBefore}
        masteryAfter={topic ? masteryPercent : masteryBefore}
        rated={rating !== null}
        onDone={() => router.back()}
        onQuiz={
          topic
            ? () => router.replace({ pathname: '/quiz/[topicId]', params: { topicId: topic.id } })
            : undefined
        }
      />
    );
  }

  return (
    <SessionRating
      title={session?.title ?? ''}
      courseLabel={courseLabel}
      closingMessage={closingMessage}
      rating={rating}
      alreadyDone={alreadyDone}
      onRate={(value) => {
        setRating(rating === value ? null : value);
        void hapticFor('selection');
      }}
      onOpenTopic={
        topic ? () => router.push({ pathname: '/topic/[topicId]', params: { topicId: topic.id } }) : undefined
      }
      onFinish={handleFinishRating}
    />
  );
}
