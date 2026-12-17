import { getPreferences } from '@/services/preferences.service';
import { StorageKeys, readJSON, updateJSON, writeJSON } from '@/services/storage';
import { setTopicMastery } from '@/services/topics.service';
import type { ISODate, MasteryLevel, StudyPreferences, StudySession } from '@/types';
import { addDays, fromISODate, toISODate, weekdayOf } from '@/utils/date';

/**
 * Persisted study sessions — what actually backs "Inizia sessione", pause /
 * complete / exit, and the skip-and-reschedule flow. A separate, lighter
 * concern from the derived "sessione" events the Calendario/Home cards
 * preview: those stay a forecast of what a day *would* look like, these are
 * the concrete, trackable record of one real session.
 */

export async function getSessions(): Promise<StudySession[]> {
  return readJSON<StudySession[]>(StorageKeys.sessions, []);
}

export async function saveSessions(sessions: StudySession[]): Promise<void> {
  await writeJSON(StorageKeys.sessions, sessions);
}

export async function getSessionById(id: string): Promise<StudySession | null> {
  const sessions = await getSessions();
  return sessions.find((session) => session.id === id) ?? null;
}

let counter = 0;
const nextId = () => `sessione-${Date.now().toString(36)}-${counter++}`;

export type EnsureSessionInput = {
  topicId: string;
  examId: string;
  title: string;
  date: ISODate;
  durationMinutes: number;
};

/**
 * Finds today's still-planned session for this topic, or creates one. If a
 * planned session already exists for that topic/date, its duration is
 * refreshed to the caller's latest figure (the plan may have just been
 * recomputed, e.g. from the "Cosa devo fare?" time slider) rather than
 * silently ignored.
 */
export async function ensureSessionForTopic(input: EnsureSessionInput): Promise<StudySession> {
  let result: StudySession | null = null;

  await updateJSON<StudySession[]>(StorageKeys.sessions, [], (sessions) => {
    const existing = sessions.find(
      (session) =>
        session.topicId === input.topicId && session.date === input.date && session.status === 'planned',
    );

    if (existing) {
      if (existing.durationMinutes === input.durationMinutes && existing.title === input.title) {
        result = existing;
        return sessions;
      }
      const updated: StudySession = {
        ...existing,
        title: input.title,
        durationMinutes: input.durationMinutes,
      };
      result = updated;
      return sessions.map((session) => (session.id === existing.id ? updated : session));
    }

    const created: StudySession = { id: nextId(), status: 'planned', ...input };
    result = created;
    return [...sessions, created];
  });

  // `result` is always assigned: every branch of the updater sets it.
  return result!;
}

/**
 * Marks a session done and, if the student answered "quanto ti senti
 * sicuro?", writes that straight onto the topic's self-reported mastery —
 * the same field the rest of the app already treats as self-reported.
 */
export async function completeSession(
  id: string,
  confidenceRating?: 1 | 2 | 3 | 4 | 5,
  actualMinutes?: number,
): Promise<void> {
  let completed: StudySession | null = null;
  const completedAt = new Date().toISOString();

  await updateJSON<StudySession[]>(StorageKeys.sessions, [], (sessions) => {
    const match = sessions.find((candidate) => candidate.id === id);
    if (!match) return sessions;
    completed = match;
    return sessions.map((candidate) =>
      candidate.id === id
        ? {
            ...candidate,
            status: 'done' as const,
            completedAt,
            ...(confidenceRating ? { rating: confidenceRating } : {}),
            ...(actualMinutes !== undefined ? { actualMinutes: Math.max(0, Math.round(actualMinutes)) } : {}),
          }
        : candidate,
    );
  });

  const session = completed as StudySession | null;
  if (!session) return;

  if (confidenceRating) {
    const mastery = (confidenceRating - 1) as MasteryLevel;
    await setTopicMastery(session.topicId, mastery);
  }
}

/** Completion fields exist only on a done session (DB check), so they leave together. */
function reopened({ completedAt, actualMinutes, rating, ...rest }: StudySession): StudySession {
  return { ...rest, status: 'planned' };
}

/**
 * Puts a completed session back to `planned`. The inverse of
 * `completeSession` *as the daily plan calls it* — without a
 * `confidenceRating` no mastery was ever written, so there is nothing else
 * to undo. Deliberately not a delete: the session keeps its identity.
 */
export async function reopenSession(id: string): Promise<void> {
  await updateJSON<StudySession[]>(StorageKeys.sessions, [], (sessions) =>
    sessions.map((candidate) =>
      candidate.id === id && candidate.status === 'done' ? reopened(candidate) : candidate,
    ),
  );
}

/**
 * Deterministic "next sensible slot": the next day the student actually
 * studies (a `preferredDays` day) whose already-planned load still leaves
 * room for this session's duration inside the daily budget. Falls back to
 * the next preferred day regardless of load if nothing fits within a
 * month — a session is never silently dropped.
 */
function findNextAvailableSlot(
  afterDate: ISODate,
  durationMinutes: number,
  preferences: StudyPreferences,
  sessions: StudySession[],
): ISODate {
  const start = fromISODate(afterDate) ?? new Date();
  const preferredDays = preferences.preferredDays.length > 0 ? preferences.preferredDays : [1, 2, 3, 4, 5];

  const loadOn = (date: ISODate) =>
    sessions
      .filter((session) => session.date === date && session.status === 'planned')
      .reduce((sum, session) => sum + session.durationMinutes, 0);

  let fallback: ISODate | null = null;
  for (let offset = 1; offset <= 30; offset++) {
    const date = toISODate(addDays(start, offset));
    if (!preferredDays.includes(weekdayOf(date))) continue;
    if (!fallback) fallback = date;
    if (loadOn(date) + durationMinutes <= preferences.dailyMinutes) return date;
  }

  return fallback ?? toISODate(addDays(start, 1));
}

export type RescheduleResult = { from: ISODate; to: ISODate; session: StudySession };

/**
 * "Skip, don't delete": marks the session skipped and immediately creates
 * its replacement on the next sensible slot. Local and deterministic —
 * urgenza/tempo-disponibile logic only, no AI.
 */
export async function skipSession(id: string): Promise<RescheduleResult | null> {
  // Preferences live under a different key and are only read: fetching them
  // outside the queued section keeps the critical section short.
  const preferences = await getPreferences();
  let result: RescheduleResult | null = null;

  await updateJSON<StudySession[]>(StorageKeys.sessions, [], (sessions) => {
    const session = sessions.find((candidate) => candidate.id === id);
    if (!session) return sessions;

    const afterSkip = sessions.map((candidate) =>
      candidate.id === id ? { ...candidate, status: 'skipped' as const } : candidate,
    );
    const to = findNextAvailableSlot(session.date, session.durationMinutes, preferences, afterSkip);
    const rescheduled: StudySession = {
      id: nextId(),
      topicId: session.topicId,
      examId: session.examId,
      title: session.title,
      date: to,
      durationMinutes: session.durationMinutes,
      status: 'planned',
    };

    result = { from: session.date, to, session: rescheduled };
    return [...afterSkip, rescheduled];
  });

  return result;
}

/** Lets the student override where a rescheduled session landed. */
export async function rescheduleSession(id: string, date: ISODate): Promise<void> {
  await updateJSON<StudySession[]>(StorageKeys.sessions, [], (sessions) =>
    sessions.map((session) => (session.id === id ? { ...session, date } : session)),
  );
}

/**
 * Background sweep: any session still "planned" for a day that has already
 * passed gets skipped-and-rescheduled the same way an explicit "Esci"
 * would, so the plan never quietly goes stale between visits.
 */
export async function autoRescheduleOverdueSessions(today: ISODate): Promise<RescheduleResult[]> {
  const preferences = await getPreferences();
  let results: RescheduleResult[] = [];

  await updateJSON<StudySession[]>(StorageKeys.sessions, [], (sessions) => {
    const overdue = sessions.filter((session) => session.status === 'planned' && session.date < today);
    results = [];
    if (overdue.length === 0) return sessions;

    let working = sessions.map((session) =>
      overdue.some((candidate) => candidate.id === session.id)
        ? { ...session, status: 'skipped' as const }
        : session,
    );

    for (const session of overdue) {
      const to = findNextAvailableSlot(today, session.durationMinutes, preferences, working);
      const rescheduled: StudySession = {
        id: nextId(),
        topicId: session.topicId,
        examId: session.examId,
        title: session.title,
        date: to,
        durationMinutes: session.durationMinutes,
        status: 'planned',
      };
      working = [...working, rescheduled];
      results.push({ from: session.date, to, session: rescheduled });
    }

    return working;
  });

  return results;
}
