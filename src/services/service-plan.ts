import { MAX_TASKS, MIN_TASK_MINUTES } from '@/services/study-plan.service';
import type { Topic } from '@/types';

/**
 * «AI di servizio» for the daily plan, the app's half. The model (through POST /api/ai/plan-build)
 * chooses which topics and how many minutes; this file checks its answer again before the app uses
 * it. The server applies the same rules (server/lib/service-plan.ts): the two copies must stay in
 * step. Anything that fails here sends the caller back to the deterministic plan.
 */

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

export function toServiceCandidates(
  topics: readonly Topic[],
  skipped: ReadonlySet<string>,
): ServicePlanCandidate[] {
  return topics.map((topic) => ({
    id: topic.id,
    title: topic.title,
    masteryPercent: Math.round((topic.mastery / 4) * 100),
    weight: topic.weight,
    wasSkippedBefore: skipped.has(topic.id),
  }));
}

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/**
 * The plan rebuilt from known values only, or null when any rule is broken: an unknown or repeated
 * topic, an activity under MIN_TASK_MINUTES, more than MAX_TASKS activities, or more minutes than
 * the student has.
 */
export function checkServicePlan(
  raw: unknown,
  candidates: readonly ServicePlanCandidate[],
  availableMinutes: number,
): ServicePlan | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as { reply?: unknown; tasks?: unknown; consideredFactors?: unknown };
  if (!Array.isArray(value.tasks) || value.tasks.length === 0 || value.tasks.length > MAX_TASKS) return null;

  const known = new Set(candidates.map((candidate) => candidate.id));
  const seen = new Set<string>();
  const tasks: ServicePlanTask[] = [];
  for (const item of value.tasks) {
    const task = item as { topicId?: unknown; minutes?: unknown; rationale?: unknown } | null;
    const topicId = typeof task?.topicId === 'string' ? task.topicId : '';
    if (!known.has(topicId) || seen.has(topicId)) return null;
    seen.add(topicId);
    if (typeof task?.minutes !== 'number' || !Number.isFinite(task.minutes)) return null;
    const minutes = Math.round(task.minutes);
    if (minutes < MIN_TASK_MINUTES) return null;
    tasks.push({ topicId, minutes, rationale: cleanText(task.rationale, 300) });
  }
  if (tasks.reduce((sum, task) => sum + task.minutes, 0) > Math.floor(availableMinutes)) return null;

  const consideredFactors = Array.isArray(value.consideredFactors)
    ? value.consideredFactors
        .map((line) => cleanText(line, 200))
        .filter(Boolean)
        .slice(0, 4)
    : [];
  return { reply: cleanText(value.reply, 300), tasks, consideredFactors };
}
