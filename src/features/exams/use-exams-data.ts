import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getExamIdsNeedingMaterial } from '@/services/exam-setup.service';
import { getCourses, getExams } from '@/services/semester.service';
import { ensureTopicsForExams } from '@/services/topics.service';
import type { Course, Exam, ID, Topic } from '@/types';

export type ExamsData = {
  loading: boolean;
  error: boolean;
  exams: Exam[];
  courses: Course[];
  topics: Topic[];
  /** Upcoming exams with no programme, no material and only the generic stand-in topics. */
  missingMaterial: Set<ID>;
  reload: () => Promise<void>;
};

/** Loads exams, courses and topics for the Esami tab, refreshing on focus. */
export function useExamsData(): ExamsData {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [exams, setExams] = useState<Exam[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [missingMaterial, setMissingMaterial] = useState<Set<ID>>(() => new Set());

  const load = useCallback(async () => {
    try {
      const [examList, courseList] = await Promise.all([getExams(), getCourses()]);
      const topicList = await ensureTopicsForExams(examList);
      const missing = await getExamIdsNeedingMaterial(examList, topicList);

      setExams(examList);
      setMissingMaterial(missing);
      setCourses(courseList);
      setTopics(topicList);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return { loading, error, exams, courses, topics, missingMaterial, reload: load };
}
