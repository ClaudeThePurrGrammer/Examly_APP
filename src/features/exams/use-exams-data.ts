import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getCourses, getExams } from '@/services/semester.service';
import { ensureTopicsForExams } from '@/services/topics.service';
import type { Course, Exam, Topic } from '@/types';

export type ExamsData = {
  loading: boolean;
  error: boolean;
  exams: Exam[];
  courses: Course[];
  topics: Topic[];
  reload: () => Promise<void>;
};

/** Loads exams, courses and topics for the Esami tab, refreshing on focus. */
export function useExamsData(): ExamsData {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [exams, setExams] = useState<Exam[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);

  const load = useCallback(async () => {
    try {
      const [examList, courseList] = await Promise.all([getExams(), getCourses()]);
      const topicList = await ensureTopicsForExams(examList);

      setExams(examList);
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

  return { loading, error, exams, courses, topics, reload: load };
}
