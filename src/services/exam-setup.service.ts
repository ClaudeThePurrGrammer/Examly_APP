import { examIdsNeedingMaterial, examNeedsMaterial } from '@/features/exams/exam-setup';
import { getMaterials } from '@/services/materials.service';
import { getTopics } from '@/services/topics.service';
import type { Exam, ID, Topic } from '@/types';
import { daysUntil } from '@/utils/date';

/**
 * Which exams still have nothing the student gave Aurey (see `examNeedsMaterial`). An exam already taken
 * is never on the list: there is nothing left to prepare, so asking for a source would only be noise.
 */
export async function getExamIdsNeedingMaterial(
  exams: Pick<Exam, 'id' | 'date'>[],
  topics: Topic[],
): Promise<Set<ID>> {
  const materials = await getMaterials();
  const upcoming = exams.filter((exam) => daysUntil(exam.date) >= 0);
  return examIdsNeedingMaterial({
    examIds: upcoming.map((exam) => exam.id),
    topics,
    materialExamIds: materials.map((material) => material.examId),
  });
}

/** One exam, read from storage: for the places that start from a topic without having its exam's data loaded. */
export async function isExamMissingMaterial(exam: Pick<Exam, 'id' | 'date'>): Promise<boolean> {
  if (daysUntil(exam.date) < 0) return false;
  const [topics, materials] = await Promise.all([getTopics(), getMaterials()]);
  return examNeedsMaterial({
    materialCount: materials.filter((material) => material.examId === exam.id).length,
    topics: topics.filter((topic) => topic.examId === exam.id),
  });
}
