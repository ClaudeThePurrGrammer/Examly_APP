import type { Course, Deadline, Exam, ISODate, StudyPreferences, Topic, Weekday } from '@/types';
import { addDays, daysUntil, fromISODate, toISODate } from '@/utils/date';

/**
 * Turns "which exam is closest", "which topics need it most" and "how much
 * time do I have" into a concrete study plan. Fully deterministic and local
 * — urgenza esame → mastery più basso → tempo disponibile — not the full
 * adaptive engine that "Planner AI" (`/planner`) will eventually provide.
 */

/** Nearest exam that hasn't happened yet, or null when nothing is upcoming. */
export function selectFocusExam(exams: Exam[], today = new Date()): Exam | null {
  const upcoming = exams
    // An unparsable date makes `daysUntil` answer 0, which reads as "today"
    // and would put a broken record in front of every real exam, showing
    // "Esame oggi" forever. A date we can't read is not a date we can plan
    // against, so it is skipped here rather than winning the comparison.
    .filter((exam) => fromISODate(exam.date) !== null)
    .filter((exam) => daysUntil(exam.date, today) >= 0)
    .sort((a, b) => daysUntil(a.date, today) - daysUntil(b.date, today));

  return upcoming[0] ?? null;
}

export type PlannedTask = {
  id: string;
  topicId: string;
  title: string;
  durationMinutes: number;
};

export type StudyPlanResult = {
  tasks: PlannedTask[];
  totalMinutes: number;
};

// Ripasso → esercizi → verifica: the natural order of one study session.
const TASK_VERBS = ['Ripassa', 'Esercizi su', 'Quiz di pratica —'];

/**
 * THE INVARIANT OF THIS MODULE: the durations of the proposed activities
 * never add up to more than the budget they were asked to fill. Everything
 * below exists to keep that true; `buildStudyPlan` asserts it before
 * returning, because the previous version silently broke it (a per-activity
 * floor of 15 minutes meant three activities could never total less than
 * 45, whatever the student had picked).
 */

/** No activity is ever shorter than this — below it, studying isn't a thing you start. */
export const MIN_TASK_MINUTES = 10;
/** More than this and a single sitting stops being one sitting. */
export const MAX_TASKS = 4;
/** How long an activity wants to be; decides how many fit in the budget. */
const TARGET_TASK_MINUTES = 30;
/** Durations are shown to a human, so they land on friendly multiples. */
const STEP_MINUTES = 5;

/**
 * **The priority rule, in one place.** Candidate topics, most in need of
 * work first: lowest preparation first, heavier topic breaking the tie.
 * The "closest exam" half of the rule is upstream — `selectFocusExam`
 * picks it, and `buildStudyPlan` only ever sees that exam's topics.
 *
 * Change the order of the plan by changing this function and nothing else.
 */
export function comparePlanPriority(a: Topic, b: Topic): number {
  return a.mastery - b.mastery || b.weight - a.weight;
}

function roundDownToStep(value: number): number {
  return Math.floor(value / STEP_MINUTES) * STEP_MINUTES;
}

/**
 * Splits a budget into `count` activity lengths that sum to *exactly* the
 * budget, none below `MIN_TASK_MINUTES`. Fewer activities are used when the
 * budget can't feed the ones asked for, and the leftover minutes go to the
 * highest-priority activities first — they're the ones worth the extra time.
 */
export function splitBudget(budgetMinutes: number, count: number): number[] {
  const budget = Math.floor(budgetMinutes);
  // Nothing fits: better to propose no plan than a two-minute activity.
  if (budget < MIN_TASK_MINUTES || count < 1) return [];

  // Drop activities until each one can clear the floor.
  let slots = Math.min(count, Math.floor(budget / MIN_TASK_MINUTES));
  if (slots < 1) slots = 1;

  const base = Math.max(MIN_TASK_MINUTES, roundDownToStep(budget / slots));
  const slices = new Array<number>(slots).fill(base);

  // `base` is rounded down, so there is always slack left, never a deficit.
  let remainder = budget - base * slots;
  for (let i = 0; remainder >= STEP_MINUTES; i = (i + 1) % slots) {
    slices[i] += STEP_MINUTES;
    remainder -= STEP_MINUTES;
  }
  if (remainder > 0) slices[0] += remainder;

  return slices;
}

/** How many activities a budget deserves: 1 to `MAX_TASKS`, never a fixed 3. */
function plannedTaskCount(budgetMinutes: number, candidateCount: number): number {
  const wanted = Math.round(budgetMinutes / TARGET_TASK_MINUTES);
  return Math.max(1, Math.min(wanted, MAX_TASKS, candidateCount));
}

/**
 * How long each activity should be, given a budget and how many topics are
 * available to fill it. The one place that answers "how do I cut up this
 * time", shared by every generator in the app: `buildStudyPlan` here and
 * the AI-facing `buildDeterministicPlan`, which used to have its own
 * arithmetic and could overflow the budget by five minutes.
 *
 * The length of the returned array is how many activities to plan.
 */
export function planDurations(budgetMinutes: number, candidateCount: number): number[] {
  const budget = Math.max(0, Math.floor(budgetMinutes));
  if (candidateCount < 1 || budget < MIN_TASK_MINUTES) return [];
  return splitBudget(budget, plannedTaskCount(budget, candidateCount));
}

/**
 * "Cosa devo fare?" — given an exam, its topics and however many minutes are
 * available right now, fills the time greedily from the weakest topic down.
 *
 * The number of activities follows the budget (1 to 4, never a fixed 3), the
 * last one is shortened to fit rather than overflowing, and when only one
 * activity fits it takes the whole budget.
 */
export function buildStudyPlan(exam: Exam, topics: Topic[], budgetMinutes: number): StudyPlanResult {
  const budget = Math.max(0, Math.floor(budgetMinutes));
  const candidates = topics.filter((topic) => topic.examId === exam.id).sort(comparePlanPriority);
  if (candidates.length === 0 || budget < MIN_TASK_MINUTES) return { tasks: [], totalMinutes: 0 };

  const durations = planDurations(budget, candidates.length);

  const tasks: PlannedTask[] = durations.map((durationMinutes, index) => {
    const topic = candidates[index];
    return {
      id: `piano-${exam.id}-${topic.id}`,
      topicId: topic.id,
      title: `${TASK_VERBS[index] ?? 'Ripassa'} ${topic.title}`,
      durationMinutes,
    };
  });

  const totalMinutes = tasks.reduce((sum, task) => sum + task.durationMinutes, 0);
  // The invariant, checked rather than trusted.
  if (totalMinutes > budget) {
    throw new Error(`Piano oltre il budget: ${totalMinutes} > ${budget}`);
  }

  return { tasks, totalMinutes };
}

export type TopicSessionOccurrence = { date: ISODate; durationMinutes: number };

/**
 * Upcoming dates where this topic would come up in the deterministic study
 * plan — the same heuristic the calendar and "Cosa devo fare?" already use,
 * filtered to one topic. Capped so a topic that's always due doesn't
 * produce dozens of rows on its detail screen.
 */
export function findUpcomingSessionsForTopic(
  topic: Topic,
  exam: Exam,
  examTopics: Topic[],
  preferences: StudyPreferences,
  today = new Date(),
  maxOccurrences = 5,
): TopicSessionOccurrence[] {
  const plan = buildStudyPlan(exam, examTopics, preferences.dailyMinutes);
  const task = plan.tasks.find((candidate) => candidate.topicId === topic.id);
  if (!task) return [];

  const horizonEnd = fromISODate(exam.date) ?? today;
  const occurrences: TopicSessionOccurrence[] = [];
  let cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  while (cursor <= horizonEnd && occurrences.length < maxOccurrences) {
    const weekday = cursor.getDay() as Weekday;
    if (preferences.preferredDays.includes(weekday)) {
      occurrences.push({ date: toISODate(cursor), durationMinutes: task.durationMinutes });
    }
    cursor = addDays(cursor, 1);
  }

  return occurrences;
}

export type UpcomingItem = {
  id: string;
  kind: 'exam' | 'deadline';
  /** The underlying Exam/Deadline id, for navigation. */
  refId: string;
  title: string;
  courseName?: string;
  date: ISODate;
  daysLeft: number;
};

/** Next `limit` exams/deadlines, merged and sorted, excluding the focus exam. */
export function selectUpcoming(
  exams: Exam[],
  deadlines: Deadline[],
  courses: Course[],
  excludeExamId: string | null,
  today = new Date(),
  limit = 3,
): UpcomingItem[] {
  const courseName = (courseId?: string) => courses.find((course) => course.id === courseId)?.name;

  const examItems: UpcomingItem[] = exams
    .filter((exam) => exam.id !== excludeExamId && daysUntil(exam.date, today) >= 0)
    .map((exam) => ({
      id: `exam-${exam.id}`,
      kind: 'exam',
      refId: exam.id,
      title: exam.name,
      courseName: courseName(exam.courseId),
      date: exam.date,
      daysLeft: daysUntil(exam.date, today),
    }));

  const deadlineItems: UpcomingItem[] = deadlines
    .filter((deadline) => daysUntil(deadline.date, today) >= 0)
    .map((deadline) => ({
      id: `deadline-${deadline.id}`,
      kind: 'deadline',
      refId: deadline.id,
      title: deadline.title,
      courseName: courseName(deadline.courseId),
      date: deadline.date,
      daysLeft: daysUntil(deadline.date, today),
    }));

  return [...examItems, ...deadlineItems].sort((a, b) => a.daysLeft - b.daysLeft).slice(0, limit);
}
