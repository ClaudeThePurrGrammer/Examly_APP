import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { buildEventsForRange } from '@/services/calendar.service';
import { getLessons } from '@/services/lessons.service';
import { getPreferences } from '@/services/preferences.service';
import { computeExamProgress, computeOverallCompletion } from '@/services/progress.service';
import { getCourses, getDeadlines, getExams } from '@/services/semester.service';
import { getSessions } from '@/services/sessions.service';
import { getTasks } from '@/services/tasks.service';
import { ensureTopicsForExams, sortByPriority } from '@/services/topics.service';
import type { Exam, ExamProgress, Topic } from '@/types';
import { addDays, toISODate } from '@/utils/date';

export type ExamProgressEntry = {
  exam: Exam;
  courseName: string;
  progress: ExamProgress;
};

export type TopicProgressEntry = {
  topic: Topic;
  examName: string;
  courseName: string;
};

export type ProgressData = {
  loading: boolean;
  empty: boolean;
  error: boolean;
  reload: () => Promise<void>;
  overallCompletion: number;
  examCount: number;
  topicCount: number;
  /** Sorted weakest preparation first — the same ordering the whole app uses. */
  examEntries: ExamProgressEntry[];
  /** Sorted weakest mastery first, across every course. */
  topicEntries: TopicProgressEntry[];
  /** Real numbers from the stored plan/preferences — never fabricated "hours studied". */
  weeklyPlannedMinutes: number;
  weeklyPlannedDays: number;
  dailyMinutesBudget: number;
};

const INITIAL: Omit<ProgressData, 'loading' | 'empty' | 'error' | 'reload'> = {
  overallCompletion: 0,
  examCount: 0,
  topicCount: 0,
  examEntries: [],
  topicEntries: [],
  weeklyPlannedMinutes: 0,
  weeklyPlannedDays: 0,
  dailyMinutesBudget: 0,
};

/**
 * Loads and derives everything the Progressi dashboard shows. "Tempo di
 * studio" reuses the same deterministic session heuristic the calendar and
 * Home already use — there is no session-tracking feature yet, so this
 * reports the *planned* pace from real stored data, never invented hours.
 */
export function useProgressData(): ProgressData {
  const [loading, setLoading] = useState(true);
  const [empty, setEmpty] = useState(false);
  const [error, setError] = useState(false);
  const [data, setData] = useState(INITIAL);

  const load = useCallback(async () => {
    try {
      await loadData();
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  async function loadData() {
    const [exams, courses, deadlines, lessons, tasks, sessions, preferences] = await Promise.all([
      getExams(),
      getCourses(),
      getDeadlines(),
      getLessons(),
      getTasks(),
      getSessions(),
      getPreferences(),
    ]);

    if (exams.length === 0) {
      setData(INITIAL);
      setEmpty(true);
      return;
    }

    const topics = await ensureTopicsForExams(exams);
    const courseName = (courseId: string) => courses.find((c) => c.id === courseId)?.name ?? '';

    const examEntries: ExamProgressEntry[] = exams
      .map((exam) => ({
        exam,
        courseName: courseName(exam.courseId),
        progress: computeExamProgress(exam, topics),
      }))
      .sort((a, b) => a.progress.completion - b.progress.completion);

    const examName = (examId: string) => exams.find((e) => e.id === examId)?.name ?? '';
    const examCourseId = (examId: string) => exams.find((e) => e.id === examId)?.courseId ?? '';

    const topicEntries: TopicProgressEntry[] = sortByPriority(topics).map((topic) => ({
      topic,
      examName: examName(topic.examId),
      courseName: courseName(examCourseId(topic.examId)),
    }));

    const today = new Date();
    const todayISO = toISODate(today);
    const weekEndISO = toISODate(addDays(today, 6));
    const weekEvents = buildEventsForRange(
      todayISO,
      weekEndISO,
      { exams, deadlines, lessons, tasks, courses, topics, sessions, preferences },
      todayISO,
    ).filter((event) => event.kind === 'sessione');

    setData({
      overallCompletion: computeOverallCompletion(exams, topics),
      examCount: exams.length,
      topicCount: topics.length,
      examEntries,
      topicEntries,
      weeklyPlannedMinutes: weekEvents.reduce((sum, event) => sum + (event.durationMinutes ?? 0), 0),
      weeklyPlannedDays: weekEvents.length,
      dailyMinutesBudget: preferences.dailyMinutes,
    });
    setEmpty(false);
  }

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return { loading, empty, error, reload: load, ...data };
}
