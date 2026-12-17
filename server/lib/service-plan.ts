/**
 * «AI di servizio» for the daily study plan: the model chooses which topics and how many minutes,
 * and this file is the code that holds it to the rules. Nothing the model returns reaches the app
 * unless every rule below holds; when one fails the app falls back to its deterministic plan
 * (src/services/deterministic-plan.ts), so a bad answer can never become a bad plan.
 *
 * The same rules are checked again in the app (src/services/service-plan.ts): the two copies must
 * stay in step.
 */

/** No activity shorter than this: mirrors MIN_TASK_MINUTES in src/services/study-plan.service.ts. */
export const SERVICE_MIN_TASK_MINUTES = 10;
/** At most this many activities: mirrors MAX_TASKS in src/services/study-plan.service.ts. */
export const SERVICE_MAX_TASKS = 4;
/** More candidates than this are not sent to the model: the prompt would grow without helping. */
export const SERVICE_MAX_CANDIDATES = 60;

export type ServicePlanCandidate = {
  id: string;
  title: string;
  masteryPercent: number;
  weight: number;
  wasSkippedBefore: boolean;
};

export type ServicePlanTask = { topicId: string; minutes: number; rationale: string };

export type ServicePlan = {
  reply: string;
  tasks: ServicePlanTask[];
  consideredFactors: string[];
};

/** Why a model's plan was refused, for the server log (never shown to the student). */
export type ServicePlanCheck = { ok: true; plan: ServicePlan } | { ok: false; reason: string };

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/**
 * Checks the model's plan against the real data and the time the student has. Returns the plan
 * rebuilt from known values only (ids, rounded minutes, trimmed text), or the reason it was refused.
 */
export function checkServicePlan(
  raw: unknown,
  candidates: readonly ServicePlanCandidate[],
  availableMinutes: number,
): ServicePlanCheck {
  if (!raw || typeof raw !== 'object') return { ok: false, reason: 'not an object' };
  const value = raw as { reply?: unknown; tasks?: unknown; consideredFactors?: unknown };
  if (!Array.isArray(value.tasks)) return { ok: false, reason: 'tasks missing' };
  if (value.tasks.length === 0) return { ok: false, reason: 'no tasks' };
  if (value.tasks.length > SERVICE_MAX_TASKS) return { ok: false, reason: 'too many tasks' };

  const known = new Set(candidates.map((candidate) => candidate.id));
  const seen = new Set<string>();
  const tasks: ServicePlanTask[] = [];
  for (const item of value.tasks) {
    const task = item as { topicId?: unknown; minutes?: unknown; rationale?: unknown } | null;
    const topicId = typeof task?.topicId === 'string' ? task.topicId : '';
    if (!known.has(topicId)) return { ok: false, reason: 'unknown topic' };
    if (seen.has(topicId)) return { ok: false, reason: 'topic repeated' };
    seen.add(topicId);
    if (typeof task?.minutes !== 'number' || !Number.isFinite(task.minutes)) {
      return { ok: false, reason: 'minutes not a number' };
    }
    const minutes = Math.round(task.minutes);
    if (minutes < SERVICE_MIN_TASK_MINUTES) return { ok: false, reason: 'task too short' };
    tasks.push({ topicId, minutes, rationale: cleanText(task.rationale, 300) });
  }

  const total = tasks.reduce((sum, task) => sum + task.minutes, 0);
  if (total > availableMinutes) return { ok: false, reason: 'over budget' };

  const consideredFactors = Array.isArray(value.consideredFactors)
    ? value.consideredFactors
        .map((line) => cleanText(line, 200))
        .filter(Boolean)
        .slice(0, 4)
    : [];

  return { ok: true, plan: { reply: cleanText(value.reply, 300), tasks, consideredFactors } };
}
