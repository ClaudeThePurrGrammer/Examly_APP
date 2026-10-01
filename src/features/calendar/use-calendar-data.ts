import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getPreferences } from '@/services/preferences.service';
import { getCourses, getDeadlines, getExams } from '@/services/semester.service';
import { getLessons } from '@/services/lessons.service';
import { getSessions } from '@/services/sessions.service';
import { getTasks } from '@/services/tasks.service';
import { ensureTopicsForExams } from '@/services/topics.service';
import type {
  Course,
  Deadline,
  Exam,
  Lesson,
  PersonalTask,
  StudyPreferences,
  StudySession,
  Topic,
} from '@/types';

export type CalendarData = {
  loading: boolean;
  error: boolean;
  exams: Exam[];
  deadlines: Deadline[];
  lessons: Lesson[];
  tasks: PersonalTask[];
  courses: Course[];
  topics: Topic[];
  sessions: StudySession[];
  preferences: StudyPreferences;
  reload: () => Promise<void>;
};

const INITIAL_PREFERENCES: StudyPreferences = {
  dailyMinutes: 60,
  preferredDays: [1, 2, 3, 4, 5],
  targetDate: null,
  priority: 'equilibrio',
};

/** Raw data behind the Calendario screen, reloaded on focus and after any CRUD action. */
export function useCalendarData(): CalendarData {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [exams, setExams] = useState<Exam[]>([]);
  const [deadlines, setDeadlines] = useState<Deadline[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [tasks, setTasks] = useState<PersonalTask[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [preferences, setPreferences] = useState<StudyPreferences>(INITIAL_PREFERENCES);

  const reload = useCallback(async () => {
    try {
      const [examList, deadlineList, lessonList, taskList, courseList, sessionList, prefs] = await Promise.all([
        getExams(),
        getDeadlines(),
        getLessons(),
        getTasks(),
        getCourses(),
        getSessions(),
        getPreferences(),
      ]);
      const topicList = await ensureTopicsForExams(examList);

      setExams(examList);
      setDeadlines(deadlineList);
      setLessons(lessonList);
      setTasks(taskList);
      setCourses(courseList);
      setTopics(topicList);
      setSessions(sessionList);
      setPreferences(prefs);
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

  return { loading, error, exams, deadlines, lessons, tasks, courses, topics, sessions, preferences, reload };
}
