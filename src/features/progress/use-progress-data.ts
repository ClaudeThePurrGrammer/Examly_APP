import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { computeExamPace, type ExamPace } from '@/features/exams/exam-pace';
import { computeExamProgress, computeOverallCompletion } from '@/services/progress.service';
import { getCourses, getExams } from '@/services/semester.service';
import { ensureTopicsForExams, sortByPriority } from '@/services/topics.service';
import type { Exam, ExamProgress, Topic } from '@/types';

export type ExamProgressEntry = {
  exam: Exam;
  courseName: string;
  progress: ExamProgress;
  /** Same rule as the Esami list (`exam-pace.ts`): `behind` turns the row warm. */
  pace: ExamPace;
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
  /** Exams not yet taken: the ones the "Preparazione media" average is computed on. */
  upcomingExamCount: number;
  topicCount: number;
  /** Upcoming exams first, weakest preparation first; exams already taken follow. */
  examEntries: ExamProgressEntry[];
  /** Sorted weakest mastery first, across every course. */
  topicEntries: TopicProgressEntry[];
};

const INITIAL: Omit<ProgressData, 'loading' | 'empty' | 'error' | 'reload'> = {
  overallCompletion: 0,
  examCount: 0,
  upcomingExamCount: 0,
  topicCount: 0,
  examEntries: [],
  topicEntries: [],
};

/**
 * Loads and derives everything the Progressi dashboard shows. Study-time
 * figures are not computed here any more: Profilo derives its own.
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
    const [exams, courses] = await Promise.all([getExams(), getCourses()]);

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
        pace: computeExamPace(exam, topics),
      }))
      // Exams already taken sit at the end: their 0% would otherwise lead the list forever.
      .sort(
        (a, b) =>
          Number(a.progress.daysLeft < 0) - Number(b.progress.daysLeft < 0) ||
          a.progress.completion - b.progress.completion,
      );

    const examName = (examId: string) => exams.find((e) => e.id === examId)?.name ?? '';
    const examCourseId = (examId: string) => exams.find((e) => e.id === examId)?.courseId ?? '';

    const topicEntries: TopicProgressEntry[] = sortByPriority(topics).map((topic) => ({
      topic,
      examName: examName(topic.examId),
      courseName: courseName(examCourseId(topic.examId)),
    }));

    setData({
      overallCompletion: computeOverallCompletion(exams, topics),
      examCount: exams.length,
      upcomingExamCount: examEntries.filter((entry) => entry.progress.daysLeft >= 0).length,
      topicCount: topics.length,
      examEntries,
      topicEntries,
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
