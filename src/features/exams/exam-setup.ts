import { isUntouchedStarter } from '@/features/program/workload';
import type { ID, Topic } from '@/types';

/**
 * Whether an exam still has nothing the student gave Aurey: no analysed material, and topics that are
 * only the generic stand-ins every exam starts with (`isUntouchedStarter`).
 *
 * A saved programme is deliberately not part of the rule: what counts is what it produced. A programme
 * that was read but never turned into topics (the analysis failed, the app was closed on the review
 * step) leaves the stand-ins in place, and the exam must keep asking for it. Once the topics exist, or a
 * material is analysed, or a topic is added or worked on by hand, the exam is set up: the rule asks for a
 * source only while there is none and never overrides topics somebody wrote.
 */
export function examNeedsMaterial(input: {
  materialCount: number;
  topics: Pick<Topic, 'title' | 'mastery' | 'notes'>[];
}): boolean {
  return input.materialCount === 0 && input.topics.every(isUntouchedStarter);
}

/**
 * The same rule for many exams at once, from data already loaded: `materialExamIds` is the `examId` of
 * every saved material (repeats and materials without an exam are fine).
 */
export function examIdsNeedingMaterial(input: {
  examIds: ID[];
  topics: Pick<Topic, 'examId' | 'title' | 'mastery' | 'notes'>[];
  materialExamIds: Iterable<ID | undefined>;
}): Set<ID> {
  const withMaterial = new Set(input.materialExamIds);
  const needing = new Set<ID>();
  for (const examId of input.examIds) {
    if (
      examNeedsMaterial({
        materialCount: withMaterial.has(examId) ? 1 : 0,
        topics: input.topics.filter((topic) => topic.examId === examId),
      })
    ) {
      needing.add(examId);
    }
  }
  return needing;
}
