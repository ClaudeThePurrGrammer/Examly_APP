import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  completeSession,
  ensureSessionForTopic,
  getSessions,
  reopenSession,
} from '@/services/sessions.service';
import { buildStudyPlan, type PlannedTask } from '@/services/study-plan.service';
import type { Exam, Topic } from '@/types';
import { addDays, toISODate } from '@/utils/date';

export const TIME_OPTIONS = [20, 30, 45, 60, 90, 120];

function closestOption(minutes: number): number {
  return TIME_OPTIONS.reduce((best, option) =>
    Math.abs(option - minutes) < Math.abs(best - minutes) ? option : best,
  );
}

/** An activity already finished today, with the length it really took. */
type CompletedTask = { topicId: string; title: string; durationMinutes: number };

export type TodayPlan = {
  /** How much time the student says they have right now. */
  minutes: number;
  setMinutes: (value: number) => void;
  tasks: PlannedTask[];
  totalMinutes: number;
  /** Topic ids already ticked off today. */
  completedTopicIds: Set<string>;
  /** First task not yet done — what the single primary action starts. */
  nextTask: PlannedTask | null;
  /** Every activity of the day is ticked off: the card switches to its closing state. */
  allDone: boolean;
  /** Tick an activity off. */
  complete: (task: PlannedTask) => Promise<void>;
  /** Put a ticked activity back among the things to do today. */
  uncomplete: (task: PlannedTask) => Promise<void>;
  /** Move an activity to tomorrow: it leaves today's list and is planned for then. */
  postpone: (task: PlannedTask) => Promise<void>;
  /** Open the real timer for one activity. */
  start: (task: PlannedTask) => Promise<string | null>;
};

/**
 * Owns Home's one question — "cosa faccio oggi" — so both the plan card and
 * the pinned primary action read the same state instead of each computing
 * its own.
 *
 * On completion: ticking an activity records a real, completed
 * `StudySession` through the existing services (`ensureSessionForTopic` +
 * `completeSession`), so the tick survives a reload and shows up in the
 * same places a timed session does. Untickling it goes through
 * `reopenSession` for the same reason: the state lives in the sessions, so
 * a local-only toggle would un-tick itself on the next focus.
 */
export function useTodayPlan(
  exam: Exam | null,
  topics: Topic[],
  defaultMinutes: number,
): TodayPlan {
  const [minutes, setMinutes] = useState(() => closestOption(defaultMinutes));
  const [completedToday, setCompletedToday] = useState<CompletedTask[]>([]);
  const [postponedTopicIds, setPostponedTopicIds] = useState<Set<string>>(new Set());

  // `defaultMinutes` arrives from storage a moment after the first render,
  // so the initial state above is computed from the loading placeholder, not
  // from the student's real daily rhythm. Without this the card always
  // opened on 1h while Impostazioni, Progressi and the Calendario all said
  // 2h. Once the student picks a chip themselves, their choice wins and
  // this stops touching it.
  const chosenByStudent = useRef(false);
  const lastDefault = useRef(defaultMinutes);

  useEffect(() => {
    if (chosenByStudent.current) return;
    if (lastDefault.current === defaultMinutes) return;
    lastDefault.current = defaultMinutes;
    setMinutes(closestOption(defaultMinutes));
  }, [defaultMinutes]);

  const chooseMinutes = useCallback((value: number) => {
    chosenByStudent.current = true;
    setMinutes(value);
  }, []);

  const completedTopicIds = useMemo(
    () => new Set(completedToday.map((task) => task.topicId)),
    [completedToday],
  );

  // What's already been done is *spent*, not re-planned: it keeps the length
  // it was actually completed with, and only the time left over is what the
  // generator gets to fill. That's what makes changing the time chip leave
  // finished activities alone instead of recomputing them away.
  const completedTasks = useMemo<PlannedTask[]>(
    () =>
      completedToday
        .filter((done) => topics.some((topic) => topic.id === done.topicId))
        .map((done) => ({
          id: `piano-fatto-${done.topicId}`,
          topicId: done.topicId,
          title: done.title,
          durationMinutes: done.durationMinutes,
        })),
    [completedToday, topics],
  );

  const completedMinutes = completedTasks.reduce((sum, task) => sum + task.durationMinutes, 0);

  const plan = useMemo(() => {
    if (!exam) return { tasks: [] as PlannedTask[], totalMinutes: 0 };
    // Only the residual budget, and only over topics still open today.
    const remainingBudget = Math.max(0, minutes - completedMinutes);
    const openTopics = topics.filter(
      (topic) => !completedTopicIds.has(topic.id) && !postponedTopicIds.has(topic.id),
    );
    return buildStudyPlan(exam, openTopics, remainingBudget);
  }, [exam, topics, minutes, completedMinutes, completedTopicIds, postponedTopicIds]);

  // Done first, then what's left to do — the sum stays within the chosen time
  // because the generator was only ever given what the done ones didn't use.
  const visibleTasks = useMemo(
    () => [...completedTasks, ...plan.tasks],
    [completedTasks, plan.tasks],
  );

  // Which of today's activities are already done — read back from the real
  // sessions, not kept only in memory, so their real durations survive a
  // reload and can be subtracted from the budget.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const today = toISODate(new Date());
      const tomorrow = toISODate(addDays(new Date(), 1));
      getSessions()
        // Unreadable storage must not leave the card in a half-built state
        // with an unhandled rejection: today simply starts empty.
        .catch(() => [])
        .then((sessions) => {
        if (cancelled) return;
        setCompletedToday(
          sessions
            .filter((session) => session.date === today && session.status === 'done')
            .map((session) => ({
              topicId: session.topicId,
              title: session.title,
              durationMinutes: session.durationMinutes,
            })),
        );
        setPostponedTopicIds(
          new Set(
            sessions
              .filter((session) => session.date === tomorrow && session.status === 'planned')
              .map((session) => session.topicId),
          ),
        );
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  // Both directions update the list *first* and write to storage after.
  //
  // They used to await the writes and only then touch state, which made the
  // tick a hostage of a disk round-trip: any await that rejected or never
  // settled left the row exactly as it was, with the press animation playing
  // and nothing happening — and the rejection vanished into the `void` at
  // the call site. A checkbox has to answer the finger; persistence is what
  // happens next, and if it fails the row goes back where it was.
  const complete = useCallback(
    async (task: PlannedTask) => {
      if (!exam || completedTopicIds.has(task.topicId)) return;
      const { topicId, title, durationMinutes } = task;

      setCompletedToday((current) => [...current, { topicId, title, durationMinutes }]);

      try {
        const session = await ensureSessionForTopic({
          topicId,
          examId: exam.id,
          title,
          date: toISODate(new Date()),
          durationMinutes,
        });
        await completeSession(session.id);
      } catch {
        setCompletedToday((current) => current.filter((entry) => entry.topicId !== topicId));
      }
    },
    [exam, completedTopicIds],
  );

  const uncomplete = useCallback(
    async (task: PlannedTask) => {
      if (!exam || !completedTopicIds.has(task.topicId)) return;
      const { topicId } = task;
      // Kept for the rollback: the entry carries the duration the activity
      // was actually finished with, which the generator can't reproduce.
      const previousEntry = completedToday.find((entry) => entry.topicId === topicId);

      setCompletedToday((current) => current.filter((entry) => entry.topicId !== topicId));

      try {
        const today = toISODate(new Date());
        const sessions = await getSessions();
        const done = sessions.find(
          (session) =>
            session.topicId === topicId && session.date === today && session.status === 'done',
        );
        if (done) await reopenSession(done.id);
      } catch {
        if (previousEntry) setCompletedToday((current) => [...current, previousEntry]);
      }
    },
    [exam, completedToday, completedTopicIds],
  );

  const postpone = useCallback(
    async (task: PlannedTask) => {
      if (!exam) return;
      await ensureSessionForTopic({
        topicId: task.topicId,
        examId: exam.id,
        title: task.title,
        date: toISODate(addDays(new Date(), 1)),
        durationMinutes: task.durationMinutes,
      });
      setPostponedTopicIds((current) => new Set(current).add(task.topicId));
    },
    [exam],
  );

  const start = useCallback(
    async (task: PlannedTask) => {
      if (!exam) return null;
      const session = await ensureSessionForTopic({
        topicId: task.topicId,
        examId: exam.id,
        title: task.title,
        date: toISODate(new Date()),
        durationMinutes: task.durationMinutes,
      });
      return session.id;
    },
    [exam],
  );

  const nextTask = visibleTasks.find((task) => !completedTopicIds.has(task.topicId)) ?? null;

  return {
    minutes,
    setMinutes: chooseMinutes,
    tasks: visibleTasks,
    totalMinutes: visibleTasks.reduce((sum, task) => sum + task.durationMinutes, 0),
    completedTopicIds,
    nextTask,
    allDone: visibleTasks.length > 0 && nextTask === null,
    complete,
    uncomplete,
    postpone,
    start,
  };
}
