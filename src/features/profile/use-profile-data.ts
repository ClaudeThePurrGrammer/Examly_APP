import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { computeStudyStreak } from '@/features/home/home-summary';
import { planFromEvents, weekDates, type WeekPlan } from '@/features/profile/profile-logic';
import { buildEventsForRange } from '@/services/calendar.service';
import { getLessons } from '@/services/lessons.service';
import { getPreferences } from '@/services/preferences.service';
import { computeOverallCompletion } from '@/services/progress.service';
import { getCourses, getDeadlines, getExams, getProfile } from '@/services/semester.service';
import { getSessions } from '@/services/sessions.service';
import { getTasks } from '@/services/tasks.service';
import { ensureTopicsForExams } from '@/services/topics.service';
import type { StudentProfile, StudyPreferences } from '@/types';
import { toISODate } from '@/utils/date';

export type ProfileStats = {
  overallCompletion: number;
  completedSessions: number;
  totalStudiedMinutes: number;
  /** Days in a row with at least one session done: the same count as Home's "Serie di studio". */
  streakDays: number;
};

const EMPTY_STATS: ProfileStats = {
  overallCompletion: 0,
  completedSessions: 0,
  totalStudiedMinutes: 0,
  streakDays: 0,
};
const EMPTY_PROFILE: StudentProfile = { name: '', university: '', degree: '' };

/**
 * Everything the Profilo screen shows. The week chart is read from the same
 * calendar source as the Calendario and Home (`buildEventsForRange`), so the
 * minutes per day are the plan the student sees elsewhere — not a second
 * estimate. It is deliberately independent of `features/progress`.
 */
export function useProfileData() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [profile, setProfile] = useState<StudentProfile>(EMPTY_PROFILE);
  const [preferences, setPreferences] = useState<StudyPreferences | null>(null);
  const [stats, setStats] = useState<ProfileStats>(EMPTY_STATS);
  const [week, setWeek] = useState<WeekPlan | null>(null);
  const [todayISO, setTodayISO] = useState(() => toISODate(new Date()));

  const load = useCallback(async () => {
    try {
      const [loadedProfile, exams, courses, deadlines, lessons, tasks, sessions, loadedPreferences] =
        await Promise.all([
          getProfile(),
          getExams(),
          getCourses(),
          getDeadlines(),
          getLessons(),
          getTasks(),
          getSessions(),
          getPreferences(),
        ]);
      const topics = await ensureTopicsForExams(exams);
      const completed = sessions.filter((session) => session.status === 'done');

      const today = toISODate(new Date());
      const dates = weekDates(today);
      const weekStart = dates[0];
      const weekEnd = dates[6];
      // `today` is passed as the week's Monday on purpose: the forecast only
      // covers days from "today" on, which would leave the days already gone
      // empty and the chart half blank. The card says "pianificati", so it
      // shows the week's plan as a whole.
      const events = buildEventsForRange(
        weekStart,
        weekEnd,
        { exams, deadlines, lessons, tasks, courses, topics, sessions, preferences: loadedPreferences },
        weekStart,
      );

      setProfile(loadedProfile);
      setPreferences(loadedPreferences);
      setStats({
        overallCompletion: computeOverallCompletion(exams, topics),
        completedSessions: completed.length,
        totalStudiedMinutes: completed.reduce((sum, session) => sum + session.durationMinutes, 0),
        streakDays: computeStudyStreak(sessions, today),
      });
      setWeek(planFromEvents(events, today));
      setTodayISO(today);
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

  return {
    loading,
    error,
    profile,
    preferences,
    stats,
    week,
    todayISO,
    setProfile,
    setPreferences,
    reload: load,
  };
}
