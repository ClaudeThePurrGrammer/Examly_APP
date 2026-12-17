// API for Home v2:
//   summarizeHome(input: HomeSummaryInput, today: ISODate): HomeSummary   (pure)
//   loadHomeSummary(today?: ISODate): Promise<HomeSummary>                 (load-home-summary.ts, reads storage)
// `today` is a local-time `YYYY-MM-DD` (toISODate(new Date())): every day here is the phone's day.

import { computeExamPace } from '@/features/exams/exam-pace';
import { computeExamProgress } from '@/services/progress.service';
import { buildStudyPlan, selectFocusExam, type StudyPlanResult } from '@/services/study-plan.service';
import type { Exam, ISODate, Material, StudySession, Topic } from '@/types';
import { addDays, daysUntil, fromISODate, toISODate } from '@/utils/date';

export type StreakBar = {
  date: ISODate;
  /** Done minutes up to today; on tomorrow's bar, the minutes already planned. */
  minutes: number;
  isToday: boolean;
  isFuture: boolean;
};

export type UpcomingExamRow = {
  exam: Exam;
  daysLeft: number;
  /** CFU, only when the exam has them (decision 10). */
  credits?: number;
  /** Warm only when behind pace (decision 3, `exam-pace.ts`). */
  behind: boolean;
};

export type HomeSummary = {
  focus: { exam: Exam; daysLeft: number; /** 0–100. */ preparation: number } | null;
  streak: number;
  bars: StreakBar[];
  today: { minutes: number; plannedCount: number };
  unorganizedMaterials: number;
  upcomingExams: UpcomingExamRow[];
};

export type HomeSummaryInput = {
  exams: Exam[];
  topics: Topic[];
  sessions: StudySession[];
  materials: Material[];
  /** `preferences.dailyMinutes`: the budget today's computed plan fills. */
  dailyMinutes: number;
};

function parseDay(today: ISODate): Date {
  // A malformed `today` is a programming error, but Home must still render.
  return fromISODate(today) ?? new Date();
}

/**
 * The day a session counts for. `completedAt` is UTC on disk, so it goes
 * through a local Date: a session finished at 00:30 belongs to that day,
 * not the one before. Sessions done before v2 have no `completedAt`; their
 * planned day is the best guess (same rule as the database import).
 */
export function completionDay(session: StudySession): ISODate | null {
  if (session.status !== 'done') return null;
  if (!session.completedAt) return session.date;
  const at = new Date(session.completedAt);
  return Number.isNaN(at.getTime()) ? session.date : toISODate(at);
}

function studiedMinutes(session: StudySession): number {
  return session.actualMinutes ?? session.durationMinutes;
}

/** Consecutive days, ending today (or yesterday if nothing is done yet today), with ≥1 done session. */
export function computeStudyStreak(sessions: StudySession[], today: ISODate): number {
  const days = new Set(sessions.map(completionDay).filter((day): day is ISODate => day !== null));
  let cursor = parseDay(today);
  // Today not studied yet doesn't break the streak: the day isn't over.
  if (!days.has(toISODate(cursor))) cursor = addDays(cursor, -1);

  let streak = 0;
  while (days.has(toISODate(cursor))) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/**
 * Seven bars: five days back, today, tomorrow. [Inference] from the Home2
 * board, where the sixth bar is today and the seventh is lighter and lower.
 */
export function computeStreakBars(sessions: StudySession[], today: ISODate): StreakBar[] {
  const start = parseDay(today);
  return [-5, -4, -3, -2, -1, 0, 1].map((offset) => {
    const date = toISODate(addDays(start, offset));
    const isFuture = offset > 0;
    const minutes = isFuture
      ? sessions
          .filter((session) => session.status === 'planned' && session.date === date)
          .reduce((sum, session) => sum + session.durationMinutes, 0)
      : sessions
          .filter((session) => completionDay(session) === date)
          .reduce((sum, session) => sum + studiedMinutes(session), 0);
    return { date, minutes, isToday: offset === 0, isFuture };
  });
}

/** Today's saved sessions, minus the skipped ones. */
function todaysSessions(sessions: StudySession[], today: ISODate): StudySession[] {
  return sessions.filter((session) => session.date === today && session.status !== 'skipped');
}

/**
 * Decision 9: sessions are only saved once "Studia" is tapped, so today is
 * mostly the computed plan. Saved sessions count first; a plan task on a
 * topic that already has one is the same activity and is not counted twice.
 */
export function summarizeToday(
  sessions: StudySession[],
  plan: StudyPlanResult | null,
  today: ISODate,
): { minutes: number; plannedCount: number } {
  const saved = todaysSessions(sessions, today);
  const savedTopicIds = new Set(saved.map((session) => session.topicId));
  const extra = (plan?.tasks ?? []).filter((task) => !savedTopicIds.has(task.topicId));
  return {
    minutes:
      saved.reduce((sum, session) => sum + session.durationMinutes, 0) +
      extra.reduce((sum, task) => sum + task.durationMinutes, 0),
    plannedCount: saved.length + extra.length,
  };
}

/**
 * Same rule as the old Home card: saved sessions spend the budget first and
 * the plan fills only what is left, over the topics not already in them.
 */
export function buildTodayPlan(
  focusExam: Exam | null,
  topics: Topic[],
  sessions: StudySession[],
  dailyMinutes: number,
  today: ISODate,
): StudyPlanResult | null {
  if (!focusExam) return null;
  const saved = todaysSessions(sessions, today);
  const savedTopicIds = new Set(saved.map((session) => session.topicId));
  const spent = saved.reduce((sum, session) => sum + session.durationMinutes, 0);
  return buildStudyPlan(
    focusExam,
    topics.filter((topic) => !savedTopicIds.has(topic.id)),
    Math.max(0, dailyMinutes - spent),
  );
}

export function countUnorganizedMaterials(materials: Material[]): number {
  return materials.filter((material) => !material.organizedAt).length;
}

/** Next exams from today, nearest first; past and undated ones excluded. */
export function selectUpcomingExams(
  exams: Exam[],
  topics: Topic[],
  today: ISODate,
  limit: number,
): UpcomingExamRow[] {
  const now = parseDay(today);
  return exams
    .filter((exam) => fromISODate(exam.date) !== null)
    .map((exam) => ({ exam, daysLeft: daysUntil(exam.date, now) }))
    .filter((row) => row.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, limit)
    .map(({ exam, daysLeft }) => ({
      exam,
      daysLeft,
      credits: exam.credits,
      behind: computeExamPace(exam, topics, now).behind,
    }));
}

export function summarizeHome(input: HomeSummaryInput, today: ISODate): HomeSummary {
  const now = parseDay(today);
  const focusExam = selectFocusExam(input.exams, now);
  const focusProgress = focusExam ? computeExamProgress(focusExam, input.topics, now) : null;

  return {
    focus:
      focusExam && focusProgress
        ? {
            exam: focusExam,
            daysLeft: focusProgress.daysLeft,
            preparation: Math.round(focusProgress.completion * 100),
          }
        : null,
    streak: computeStudyStreak(input.sessions, today),
    bars: computeStreakBars(input.sessions, today),
    today: summarizeToday(
      input.sessions,
      buildTodayPlan(focusExam, input.topics, input.sessions, input.dailyMinutes, today),
      today,
    ),
    unorganizedMaterials: countUnorganizedMaterials(input.materials),
    upcomingExams: selectUpcomingExams(input.exams, input.topics, today, 3),
  };
}
