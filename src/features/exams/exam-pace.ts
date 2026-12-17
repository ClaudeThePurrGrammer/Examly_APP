import type { Exam, Topic } from '@/types';
import { daysUntil } from '@/utils/date';

/**
 * How many argomenti a week a student can realistically bring to
 * "consolidato". Above this the exam turns warm: it isn't the date that is
 * close, it's the work that no longer fits in the time left. A seven-day
 * exam with everything consolidated stays calm; a three-week exam with
 * twelve topics still at zero does not.
 */
export const PACE_LIMIT_PER_WEEK = 3;

/** Same threshold as `topicStatus`: from 3 out of 4 a topic counts as consolidated. */
const CONSOLIDATED_MASTERY = 3;

export type ExamPace = {
  /** Topics of this exam still below "consolidato". */
  toConsolidate: number;
  /** "4 argomenti da consolidare in 3 settimane". */
  line: string;
  /** True when the work left no longer fits the time left at `PACE_LIMIT_PER_WEEK`. */
  behind: boolean;
};

function timeLeftPhrase(daysLeft: number): string {
  if (daysLeft <= 0) return 'oggi';
  if (daysLeft === 1) return 'entro domani';
  if (daysLeft < 7) return `in ${daysLeft} giorni`;
  const weeks = Math.round(daysLeft / 7);
  return `in ${weeks} ${weeks === 1 ? 'settimana' : 'settimane'}`;
}

export function computeExamPace(exam: Exam, topics: Topic[], today = new Date()): ExamPace {
  const examTopics = topics.filter((topic) => topic.examId === exam.id);
  const toConsolidate = examTopics.filter((topic) => topic.mastery < CONSOLIDATED_MASTERY).length;
  const daysLeft = daysUntil(exam.date, today);

  let line: string;
  if (examTopics.length === 0) line = 'Nessun argomento ancora';
  else if (toConsolidate === 0) line = 'Tutti gli argomenti consolidati';
  else
    line = `${toConsolidate} ${toConsolidate === 1 ? 'argomento' : 'argomenti'} da consolidare ${timeLeftPhrase(daysLeft)}`;

  // Per-week pace over the days actually left; on the day itself, all of it.
  const perWeek = toConsolidate === 0 ? 0 : (toConsolidate * 7) / Math.max(daysLeft, 1);
  const behind = daysLeft >= 0 && perWeek > PACE_LIMIT_PER_WEEK;

  return { toConsolidate, line, behind };
}
