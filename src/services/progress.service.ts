import type { Exam, ExamProgress, MasteryLevel, Topic } from '@/types';
import { daysUntil } from '@/utils/date';

/** Preparazione per esame e a livello di semestre, derivata dagli argomenti. */

export function computeExamProgress(exam: Exam, topics: Topic[], today = new Date()): ExamProgress {
  const examTopics = topics.filter((topic) => topic.examId === exam.id);
  const averageMastery =
    examTopics.length === 0
      ? 0
      : examTopics.reduce((sum, topic) => sum + topic.mastery, 0) / examTopics.length;

  return {
    examId: exam.id,
    completion: averageMastery / 4,
    averageMastery,
    daysLeft: daysUntil(exam.date, today),
  };
}

/**
 * Preparazione media across the exams still ahead — the number Home shows
 * as "I tuoi progressi" and Progressi as "preparazione media".
 *
 * Two things this deliberately does NOT do any more:
 * - it no longer averages the per-exam averages, which weighted a one-topic
 *   exam exactly like an eight-topic one (8 topics at zero plus 1 topic at
 *   full read as 50%, when the real figure over topics is 11%);
 * - it no longer counts exams whose date has passed, which used to sit at
 *   0% forever and drag the number down month after month with no way for
 *   the student to remove them short of deleting the exam.
 */
export function computeOverallCompletion(exams: Exam[], topics: Topic[], today = new Date()): number {
  const upcomingExamIds = new Set(
    exams.filter((exam) => daysUntil(exam.date, today) >= 0).map((exam) => exam.id),
  );
  const tracked = topics.filter((topic) => upcomingExamIds.has(topic.examId));
  if (tracked.length === 0) return 0;

  return tracked.reduce((sum, topic) => sum + topic.mastery, 0) / (tracked.length * 4);
}

/**
 * Domain-level reading of a topic's mastery. Deliberately UI-agnostic — the
 * screen decides which color/tone each status gets, this only decides what
 * the status *is*. Tone is measured on purpose: "needs attention", never
 * "behind" or "failing".
 */
export type TopicStatus = 'attenzione' | 'in-corso' | 'consolidato';

export function topicStatus(mastery: MasteryLevel): { label: string; status: TopicStatus } {
  if (mastery <= 1) return { label: 'Necessita attenzione', status: 'attenzione' };
  if (mastery === 2) return { label: 'In corso', status: 'in-corso' };
  return { label: 'Consolidato', status: 'consolidato' };
}
