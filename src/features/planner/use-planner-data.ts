import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import type { StudyPlanContext } from '@/services/AIService';
import { getPreferences } from '@/services/preferences.service';
import { getCourses, getDeadlines, getExams } from '@/services/semester.service';
import { getSessions } from '@/services/sessions.service';
import { ensureTopicsForExams } from '@/services/topics.service';
import type { Course } from '@/types';
import { toISODate } from '@/utils/date';

export type PlannerData = {
  loading: boolean;
  /** No exams to plan against yet. */
  empty: boolean;
  error: boolean;
  courses: Course[];
  /** Ready to hand straight to `AIService.generateStudyPlan` once `availableMinutes` is set. */
  baseContext: Omit<StudyPlanContext, 'availableMinutes'> | null;
  reload: () => Promise<void>;
};

/** Raw data the AI Study Planner reasons over — loaded once, reused across every "quanto tempo hai" answer. */
export function usePlannerData(): PlannerData {
  const [loading, setLoading] = useState(true);
  const [empty, setEmpty] = useState(false);
  const [error, setError] = useState(false);
  const [courses, setCourses] = useState<Course[]>([]);
  const [baseContext, setBaseContext] = useState<Omit<StudyPlanContext, 'availableMinutes'> | null>(null);

  const reload = useCallback(async () => {
    try {
      const [exams, courseList, deadlines, sessions, preferences] = await Promise.all([
        getExams(),
        getCourses(),
        getDeadlines(),
        getSessions(),
        getPreferences(),
      ]);

      setCourses(courseList);

      if (exams.length === 0) {
        setBaseContext(null);
        setEmpty(true);
        setError(false);
        return;
      }

      const topics = await ensureTopicsForExams(exams);

      setBaseContext({
        exams,
        topics,
        deadlines,
        sessions,
        preferences,
        today: toISODate(new Date()),
      });
      setEmpty(false);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { loading, empty, error, courses, baseContext, reload };
}
