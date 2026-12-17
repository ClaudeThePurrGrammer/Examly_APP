import type { Exam, Topic } from '@/types';

import { sortByPriority } from '@/services/topics.service';

/**
 * The three weakest topics of the exam Aurey is talking about. The exam is
 * the one on screen when there is one, else the focus exam — the same
 * `viewedExam ?? focusExam` that the opening-prompt hints and the grounding
 * line use for the *name*, so the topic and the exam it is said to belong to
 * always agree. A viewed exam that no longer exists arrives here as `null`
 * and falls back to the focus exam with the focus exam's own name.
 */
export function weakestTopicsFor(
  topics: Topic[],
  viewedExam: Pick<Exam, 'id'> | null,
  focusExam: Pick<Exam, 'id'> | null,
): { title: string; masteryPercent: number }[] {
  const exam = viewedExam ?? focusExam;
  if (!exam) return [];
  return sortByPriority(topics.filter((topic) => topic.examId === exam.id))
    .slice(0, 3)
    .map((topic) => ({ title: topic.title, masteryPercent: Math.round((topic.mastery / 4) * 100) }));
}
