import type { Deadline, Exam, ISODate, StudySession } from '@/types';
import { formatDuration, fromISODate } from '@/utils/date';

/** Every reminder fires at this local hour: sessions have no time of day, so a fixed morning slot is the honest choice. */
export const REMINDER_HOUR = 9;
/** iOS keeps at most 64 pending local notifications; stay below it so nothing is silently dropped. */
export const MAX_SCHEDULED = 60;
/** Days before an exam on which a reminder fires. */
export const EXAM_LEAD_DAYS = [7, 3, 1] as const;
/** Days before a deadline (0 = the day itself). */
export const DEADLINE_LEAD_DAYS = [1, 0] as const;

export type PlannedReminder = { id: string; fireAt: Date; title: string; body: string };

type PlanInput = { sessions: StudySession[]; exams: Exam[]; deadlines: Deadline[]; now: Date };

/** `REMINDER_HOUR` local on `date` minus `daysBefore`; built from parts so DST never shifts the hour. */
function fireTime(date: ISODate, daysBefore: number): Date | null {
  const day = fromISODate(date);
  if (!day) return null;
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() - daysBefore, REMINDER_HOUR, 0, 0, 0);
}

function sessionReminder(date: ISODate, list: StudySession[]): Omit<PlannedReminder, 'fireAt'> {
  const title = 'Oggi si studia';
  if (list.length === 1) {
    return {
      id: `sessions:${date}`,
      title,
      body: `${list[0].title} · ${formatDuration(list[0].durationMinutes)}`,
    };
  }
  const total = list.reduce((sum, session) => sum + session.durationMinutes, 0);
  return {
    id: `sessions:${date}`,
    title,
    body: `${list.length} sessioni in programma, ${formatDuration(total)} in tutto`,
  };
}

export function buildReminderPlan({ sessions, exams, deadlines, now }: PlanInput): PlannedReminder[] {
  const all: PlannedReminder[] = [];
  const push = (reminder: Omit<PlannedReminder, 'fireAt'>, fireAt: Date | null) => {
    if (fireAt && fireAt.getTime() > now.getTime()) all.push({ ...reminder, fireAt });
  };

  const byDay = new Map<ISODate, StudySession[]>();
  for (const session of sessions) {
    if (session.status !== 'planned') continue;
    byDay.set(session.date, [...(byDay.get(session.date) ?? []), session]);
  }
  for (const [date, list] of byDay) push(sessionReminder(date, list), fireTime(date, 0));

  for (const exam of exams) {
    for (const lead of EXAM_LEAD_DAYS) {
      push(
        {
          id: `exam:${exam.id}:${lead}d`,
          title: exam.name,
          body: lead === 1 ? "L'esame è domani" : `Mancano ${lead} giorni all'esame`,
        },
        fireTime(exam.date, lead),
      );
    }
  }

  for (const deadline of deadlines) {
    for (const lead of DEADLINE_LEAD_DAYS) {
      push(
        {
          id: `deadline:${deadline.id}:${lead}d`,
          title: deadline.title,
          body: lead === 0 ? 'Scade oggi' : 'Scade domani',
        },
        fireTime(deadline.date, lead),
      );
    }
  }

  // Id as tie-breaker keeps the cut at the cap deterministic.
  return all
    .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime() || a.id.localeCompare(b.id))
    .slice(0, MAX_SCHEDULED);
}
