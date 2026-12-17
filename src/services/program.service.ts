import { isUntouchedStarter, weightsFromHours } from '@/features/program/workload';
import { StorageKeys, readJSON, updateJSON } from '@/services/storage';
import type { ID, Topic } from '@/types';

/**
 * The course programme of an exam (Markdown) and the topics created from it.
 * Local only, like materials: `subscriptions`-style server tables do not exist for it yet.
 */

export type ExamProgram = {
  markdown: string;
  sourceName?: string;
  updatedAt: string;
};

type Programs = Record<ID, ExamProgram>;

export async function getProgram(examId: ID): Promise<ExamProgram | undefined> {
  return (await readJSON<Programs>(StorageKeys.examPrograms, {}))[examId];
}

export async function saveProgram(examId: ID, program: Omit<ExamProgram, 'updatedAt'>): Promise<void> {
  await updateJSON<Programs>(StorageKeys.examPrograms, {}, (all) => ({
    ...all,
    [examId]: { ...program, updatedAt: new Date().toISOString() },
  }));
}

export type ProgramTopicInput = { title: string; estimatedHours: number };

let counter = 0;
const nextId = (examId: ID) => `argomento-${examId}-${Date.now().toString(36)}-p${counter++}`;

/**
 * Creates the chosen topics for an exam. The four generic starter topics are dropped
 * when the student has not touched them (no mastery, no notes), since the programme
 * replaces them; a topic the student already has with the same name is kept as it is.
 * Weights are redistributed from the hours so the plan prioritises the heavy topics.
 * Returns how many topics were added and how many generic ones were replaced.
 */
export async function applyProgramTopics(
  examId: ID,
  items: ProgramTopicInput[],
): Promise<{ added: number; replaced: number }> {
  if (items.length === 0) return { added: 0, replaced: 0 };
  let added = 0;
  let replaced = 0;
  await updateJSON<Topic[]>(StorageKeys.topics, [], (topics) => {
    const own = topics.filter((topic) => topic.examId === examId);
    const kept = own.filter((topic) => !isUntouchedStarter(topic));
    replaced = own.length - kept.length;
    const existing = new Set(kept.map((topic) => topic.title.trim().toLowerCase()));
    const fresh = items.filter((item) => !existing.has(item.title.trim().toLowerCase()));
    const weights = weightsFromHours(fresh.map((item) => item.estimatedHours));
    const created: Topic[] = fresh.map((item, index) => ({
      id: nextId(examId),
      examId,
      title: item.title.trim(),
      weight: weights[index],
      mastery: 0,
      notes: '',
      estimatedHours: item.estimatedHours,
    }));
    added = created.length;
    return [...topics.filter((topic) => topic.examId !== examId || !isUntouchedStarter(topic)), ...created];
  });
  return { added, replaced };
}
