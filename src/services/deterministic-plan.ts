import type { PlanRequest } from '@/services/plan-request';
import { planDurations } from '@/services/study-plan.service';
import type { Deadline, Exam, ISODate, MasteryLevel, StudySession, Topic } from '@/types';
import { daysUntil, fromISODate } from '@/utils/date';

/**
 * The math behind "Cosa devo fare?" — urgenza esame → mastery più basso →
 * tempo disponibile. This stays 100% local and deterministic on purpose
 * (see AIService's cost-control rule): no provider, however good, decides
 * *which* topic or *how many* minutes. Both `LocalAIService` (fully local)
 * and `RemoteAIService` (AI only writes the surrounding prose) share this
 * one implementation, so the numbers never drift between the two.
 */

export type DeterministicTask = {
  topicId: string;
  examId: string;
  topicTitle: string;
  durationMinutes: number;
  masteryBefore: MasteryLevel;
  wasSkippedBefore: boolean;
};

export type DeterministicPlanCore = {
  focusExam: Exam | null;
  /**
   * The budget the plan was actually built against — the student's chips,
   * unless the free-text request named a different one. Callers must read
   * the minutes from here rather than from their own input, or the prose
   * ends up quoting a number the plan didn't use.
   */
  availableMinutes: number;
  tasks: DeterministicTask[];
  totalMinutes: number;
  /** Whether this plan already covers every topic still below full mastery. */
  coveredAllRemaining: boolean;
  remainingTopicsCount: number;
};

export type DeterministicPlanInput = {
  exams: Exam[];
  topics: Topic[];
  sessions: StudySession[];
  availableMinutes: number;
  today: ISODate;
  /**
   * What the student asked for in their own words, already reduced to
   * levers by `parsePlanRequest`. It can move the focus exam, the budget,
   * the ordering and which topics are eligible — it can never change *how*
   * the minutes are cut up, which stays `planDurations` for the whole app.
   */
  request?: PlanRequest | null;
};

export function pickFocusExam(exams: Exam[], todayISO: ISODate): Exam | null {
  const today = fromISODate(todayISO) ?? new Date();
  const upcoming = exams
    // Same guard as `selectFocusExam`: a date we can't read answers 0 days,
    // which would beat every real exam.
    .filter((exam) => fromISODate(exam.date) !== null)
    .filter((exam) => daysUntil(exam.date, today) >= 0)
    .sort((a, b) => daysUntil(a.date, today) - daysUntil(b.date, today));
  return upcoming[0] ?? null;
}

export function buildDeterministicPlan(input: DeterministicPlanInput): DeterministicPlanCore {
  const { exams, topics, sessions, today } = input;
  const request = input.request ?? null;

  // An exam named in the request wins over the nearest one — but only if it
  // still exists; a stale id falls back rather than emptying the plan.
  const requestedExam = request?.examId
    ? (exams.find((exam) => exam.id === request.examId) ?? null)
    : null;
  const focusExam = requestedExam ?? pickFocusExam(exams, today);
  if (!focusExam) {
    return {
      focusExam: null,
      availableMinutes: request?.minutes ?? input.availableMinutes,
      tasks: [],
      totalMinutes: 0,
      coveredAllRemaining: false,
      remainingTopicsCount: 0,
    };
  }

  const availableMinutes = request?.minutes ?? input.availableMinutes;

  const excluded = new Set(request?.excludedTopicIds ?? []);
  const allExamTopics = topics.filter((topic) => topic.examId === focusExam.id);
  const eligible = allExamTopics.filter((topic) => !excluded.has(topic.id));
  // Excluding everything would produce an empty plan, which reads as a bug
  // rather than as an answer: the exclusion is dropped instead.
  const examTopics = eligible.length > 0 ? eligible : allExamTopics;
  const skippedTopicIds = new Set(
    sessions.filter((session) => session.status === 'skipped').map((session) => session.topicId),
  );

  // Weakest, heaviest, and previously-skipped topics rise to the top.
  //
  // `emphasis` only tilts this ordering. `weak` squares the gap to full
  // mastery, so a topic at 0 outranks one at 2 even when the latter weighs
  // more; `review` inverts the gap, bringing up what's already consolidated
  // and needs keeping warm. Neither adds or removes a topic — that's what
  // the exclusions are for.
  const emphasis = request?.emphasis ?? null;
  const scored = examTopics
    .map((topic) => {
      const gap = 5 - topic.mastery;
      const base =
        emphasis === 'weak'
          ? topic.weight * gap * gap
          : emphasis === 'review'
            ? topic.weight * (1 + topic.mastery)
            : topic.weight * gap;
      return { topic, score: base * (skippedTopicIds.has(topic.id) ? 1.5 : 1) };
    })
    .sort((a, b) =>
      emphasis === 'review'
        ? b.score - a.score || b.topic.mastery - a.topic.mastery
        : b.score - a.score || a.topic.mastery - b.topic.mastery,
    );

  // How the time is cut up is decided in ONE place for the whole app
  // (`planDurations`), so this generator and the Home one can never again
  // disagree on how many activities fit — or overflow what the student said
  // they had. The scoring above still decides *which* topics, and in which
  // order; only the minutes come from there.
  const durations = planDurations(availableMinutes, examTopics.length);
  const chosen = scored.slice(0, durations.length);

  const tasks: DeterministicTask[] = chosen.map(({ topic }, index) => ({
    topicId: topic.id,
    examId: focusExam.id,
    topicTitle: topic.title,
    durationMinutes: durations[index],
    masteryBefore: topic.mastery,
    wasSkippedBefore: skippedTopicIds.has(topic.id),
  }));

  const remainingTopicsCount = examTopics.filter((topic) => topic.mastery < 4).length;

  return {
    focusExam,
    availableMinutes,
    tasks,
    totalMinutes: tasks.reduce((sum, task) => sum + task.durationMinutes, 0),
    coveredAllRemaining: chosen.length >= remainingTopicsCount,
    remainingTopicsCount,
  };
}

// Ripasso → quiz → consolidamento: the natural shape of one short session.
// Position in the plan picks the verb, same rule the app has used since Fase 5.
const TASK_TITLE_BUILDERS: ((topicTitle: string) => string)[] = [
  (topicTitle) => `Ripasso ${topicTitle}`,
  () => 'Quiz veloce',
  () => 'Rilettura appunti',
  (topicTitle) => `Esercizi su ${topicTitle}`,
];

export function localTaskTitle(index: number, topicTitle: string): string {
  return TASK_TITLE_BUILDERS[index % TASK_TITLE_BUILDERS.length](topicTitle);
}

export function buildLocalReply(
  availableMinutes: number,
  coveredAllRemaining: boolean,
  totalMinutes: number,
): string {
  if (availableMinutes <= 15) return 'Pochissimo tempo: meglio una cosa sola, fatta bene.';
  if (coveredAllRemaining) return 'Bastano. Ecco cosa darei priorità.';
  if (totalMinutes < availableMinutes * 0.7) {
    return 'Hai più tempo del necessario: ne approfitto per coprire di più.';
  }
  return 'È stretto, ma ci si lavora — ecco il minimo che conta davvero.';
}

/**
 * `index` matters: the plan is ordered worst-first, so only the opening task
 * can claim to be *the* weakest. Without it, a plan with two low-mastery
 * topics told the student twice that each was "the weakest", which reads as
 * generated filler and quietly undermines the rest of the reasoning.
 */
export function buildLocalRationale(
  task: DeterministicTask,
  examName: string,
  index: number,
): string {
  if (task.wasSkippedBefore) return 'Una sessione su questo argomento era stata saltata: ripartiamo da qui.';
  if (task.masteryBefore <= 1) {
    return index === 0
      ? `È l'argomento più debole per ${examName}.`
      : 'Anche questo è ancora indietro.';
  }
  if (task.masteryBefore === 2) return 'Ancora in corso: vale la pena consolidarlo.';
  return "Un ripasso veloce prima dell'esame, per tenerlo saldo.";
}

export function buildLocalConsideredFactors(
  focusExam: Exam,
  examTopics: Topic[],
  deadlines: Deadline[],
  skippedTopicIds: Set<string>,
  dailyMinutesBudget: number,
  todayISO: ISODate,
): string[] {
  const today = fromISODate(todayISO) ?? new Date();
  const daysLeft = daysUntil(focusExam.date, today);
  const remaining = examTopics.filter((topic) => topic.mastery < 4).length;

  const factors = [
    `${focusExam.name} tra ${daysLeft} ${daysLeft === 1 ? 'giorno' : 'giorni'}.`,
    remaining === 0
      ? 'Tutti gli argomenti già consolidati per questo esame.'
      : `${remaining} ${remaining === 1 ? 'argomento' : 'argomenti'} ancora da consolidare.`,
  ];

  const upcomingDeadline = deadlines
    .filter((deadline) => deadline.courseId === focusExam.courseId)
    .map((deadline) => ({ deadline, daysLeft: daysUntil(deadline.date, today) }))
    .filter(({ daysLeft: d }) => d >= 0 && d <= 5)
    .sort((a, b) => a.daysLeft - b.daysLeft)[0];
  if (upcomingDeadline) {
    factors.push(
      `Scadenza "${upcomingDeadline.deadline.title}" tra ${upcomingDeadline.daysLeft} ${upcomingDeadline.daysLeft === 1 ? 'giorno' : 'giorni'}.`,
    );
  }

  const skippedCount = examTopics.filter((topic) => skippedTopicIds.has(topic.id)).length;
  if (skippedCount > 0) {
    factors.push(
      `${skippedCount} ${skippedCount === 1 ? 'sessione saltata' : 'sessioni saltate'} da recuperare.`,
    );
  }

  factors.push(`Il tuo ritmo abituale è ${dailyMinutesBudget} min al giorno.`);

  return factors;
}
