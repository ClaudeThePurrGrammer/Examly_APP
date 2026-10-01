import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getPreferences } from '@/services/preferences.service';
import { computeExamProgress, computeOverallCompletion } from '@/services/progress.service';
import { getCourses, getDeadlines, getExams, getProfile, isSemesterEmpty } from '@/services/semester.service';
import { autoRescheduleOverdueSessions } from '@/services/sessions.service';
import { selectFocusExam, selectUpcoming, type UpcomingItem } from '@/services/study-plan.service';
import { ensureTopicsForExams } from '@/services/topics.service';
import type { Exam, ExamProgress, StudentProfile, Topic } from '@/types';
import { toISODate } from '@/utils/date';

export type ExamProgressRow = { exam: Exam; progress: ExamProgress };

export type HomeData = {
  loading: boolean;
  empty: boolean;
  error: boolean;
  reload: () => Promise<void>;
  profile: StudentProfile;
  focusExam: Exam | null;
  focusProgress: ExamProgress | null;
  /** All topics on record — the "Cosa devo fare?" card filters to the focus exam itself. */
  topics: Topic[];
  /** The student's usual daily budget, used as the card's starting selection. */
  defaultMinutes: number;
  upcoming: UpcomingItem[];
  overallCompletion: number;
  examProgressList: ExamProgressRow[];
};

const INITIAL: Omit<HomeData, 'loading' | 'empty' | 'error' | 'reload'> = {
  profile: { name: '', university: '', degree: '' },
  focusExam: null,
  focusProgress: null,
  topics: [],
  defaultMinutes: 60,
  upcoming: [],
  overallCompletion: 0,
  examProgressList: [],
};

/**
 * Loads and derives everything the Home screen shows, straight from the
 * Fase 1 services — nothing here is hardcoded in the component. Reloads
 * whenever Home regains focus, so returning from onboarding, an "Aggiungi…"
 * flow, or Impostazioni always reflects the latest saved data.
 */
export function useHomeData(): HomeData {
  const [loading, setLoading] = useState(true);
  const [empty, setEmpty] = useState(false);
  const [error, setError] = useState(false);
  const [data, setData] = useState(INITIAL);

  const load = useCallback(async () => {
    try {
      // Quietly resolves any session whose day has already passed — the
      // plan never goes stale just because the app wasn't opened that day.
      await autoRescheduleOverdueSessions(toISODate(new Date()));

      const [profile, courses, exams, deadlines, preferences, semesterEmpty] = await Promise.all([
        getProfile(),
        getCourses(),
        getExams(),
        getDeadlines(),
        getPreferences(),
        isSemesterEmpty(),
      ]);

      if (semesterEmpty) {
        setData(INITIAL);
        setEmpty(true);
        setError(false);
        return;
      }

      const topics = await ensureTopicsForExams(exams);
      const focusExam = selectFocusExam(exams);
      const focusProgress = focusExam ? computeExamProgress(focusExam, topics) : null;

      setData({
        profile,
        focusExam,
        focusProgress,
        topics,
        defaultMinutes: preferences.dailyMinutes,
        upcoming: selectUpcoming(exams, deadlines, courses, focusExam?.id ?? null),
        overallCompletion: computeOverallCompletion(exams, topics),
        examProgressList: exams
          .map((exam) => ({ exam, progress: computeExamProgress(exam, topics) }))
          .sort((a, b) => a.progress.daysLeft - b.progress.daysLeft)
          .slice(0, 3),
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
      load();
    }, [load]),
  );

  return { loading, empty, error, reload: load, ...data };
}
