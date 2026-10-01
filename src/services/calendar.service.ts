import { buildStudyPlan, selectFocusExam } from '@/services/study-plan.service';
import type {
  Course,
  Deadline,
  Exam,
  ISODate,
  Lesson,
  PersonalTask,
  StudyPreferences,
  StudySession,
  Topic,
} from '@/types';
import { eachDateInRange, isWithinRange, weekdayOf } from '@/utils/date';

/**
 * Normalises every dated thing in the app — esami, scadenze, lezioni, task
 * personali, and a derived study session — into one `CalendarEvent` shape
 * the Calendario screen can render without knowing where each one came
 * from. Deliberately UI-agnostic: no colors or icons here, the screen owns
 * how each kind looks (see `features/calendar/kind-meta.ts`).
 */

export type CalendarEventKind = 'esame' | 'scadenza' | 'lezione' | 'sessione' | 'task';

export type CalendarEvent = {
  /** Unique per rendered instance — a recurring lesson gets one id per date. */
  id: string;
  kind: CalendarEventKind;
  date: ISODate;
  title: string;
  subtitle?: string;
  startTime?: string;
  endTime?: string;
  durationMinutes?: number;
  /** The underlying record's id — Exam/Deadline/Lesson/PersonalTask/Topic. */
  refId: string;
  /** Whether this instance can be edited/deleted from the calendar itself. */
  editable: boolean;
};

function courseName(courses: Course[], courseId?: string): string | undefined {
  return courses.find((course) => course.id === courseId)?.name;
}

function examEvents(exams: Exam[], courses: Course[], start: ISODate, end: ISODate): CalendarEvent[] {
  return exams
    .filter((exam) => isWithinRange(exam.date, start, end))
    .map((exam) => ({
      id: `esame-${exam.id}`,
      kind: 'esame' as const,
      date: exam.date,
      title: exam.name,
      subtitle: courseName(courses, exam.courseId),
      refId: exam.id,
      editable: false,
    }));
}

function deadlineEvents(
  deadlines: Deadline[],
  courses: Course[],
  start: ISODate,
  end: ISODate,
): CalendarEvent[] {
  return deadlines
    .filter((deadline) => isWithinRange(deadline.date, start, end))
    .map((deadline) => ({
      id: `scadenza-${deadline.id}`,
      kind: 'scadenza' as const,
      date: deadline.date,
      title: deadline.title,
      subtitle: courseName(courses, deadline.courseId),
      refId: deadline.id,
      editable: true,
    }));
}

/** Expands each recurring lesson into one instance per matching weekday in range. */
function lessonEvents(lessons: Lesson[], courses: Course[], start: ISODate, end: ISODate): CalendarEvent[] {
  const dates = eachDateInRange(start, end);
  const events: CalendarEvent[] = [];

  for (const date of dates) {
    const weekday = weekdayOf(date);
    for (const lesson of lessons) {
      if (lesson.weekday !== weekday) continue;
      events.push({
        id: `lezione-${lesson.id}-${date}`,
        kind: 'lezione',
        date,
        title: courseName(courses, lesson.courseId) ?? 'Lezione',
        subtitle: lesson.location,
        startTime: lesson.startTime,
        endTime: lesson.endTime,
        refId: lesson.id,
        editable: true,
      });
    }
  }

  return events;
}

function taskEvents(tasks: PersonalTask[], start: ISODate, end: ISODate): CalendarEvent[] {
  return tasks
    .filter((task) => isWithinRange(task.date, start, end))
    .map((task) => ({
      id: `task-${task.id}`,
      kind: 'task' as const,
      date: task.date,
      title: task.title,
      refId: task.id,
      editable: true,
    }));
}

/**
 * One "Sessione di studio" event per preferred day between today and the
 * focus exam. Mostly a forecast (derived, not stored — the same
 * deterministic heuristic Home's "Cosa devo fare?" card uses, spread across
 * the days it applies to, `editable: false`): the adaptive schedule
 * "Planner AI" will eventually own this fully. But wherever a *real*,
 * persisted `StudySession` already exists for that date (created by
 * "Inizia sessione" or an applied plan), that concrete session takes over
 * the day's event instead of the forecast — it has a real id, so it's the
 * one that can actually be swiped to "Sposta a domani" (`editable: true`).
 */
function studySessionEvents(
  exams: Exam[],
  topics: Topic[],
  sessions: StudySession[],
  preferences: StudyPreferences,
  start: ISODate,
  end: ISODate,
  today: ISODate,
): CalendarEvent[] {
  const focusExam = selectFocusExam(exams);
  if (!focusExam) return [];

  const realSessions = sessions.filter(
    (session) => session.status === 'planned' && isWithinRange(session.date, start, end),
  );
  const realDates = new Set(realSessions.map((session) => session.date));

  const realEvents: CalendarEvent[] = realSessions.map((session) => ({
    id: `sessione-${session.id}`,
    kind: 'sessione' as const,
    date: session.date,
    title: session.title,
    subtitle: topics.find((topic) => topic.id === session.topicId)?.title,
    durationMinutes: session.durationMinutes,
    refId: session.id,
    editable: true,
  }));

  const plan = buildStudyPlan(focusExam, topics, preferences.dailyMinutes);
  if (plan.tasks.length === 0) return realEvents;

  const horizonStart = today > start ? today : start;
  const horizonEnd = focusExam.date < end ? focusExam.date : end;
  if (horizonStart > horizonEnd) return realEvents;

  const forecastEvents: CalendarEvent[] = eachDateInRange(horizonStart, horizonEnd)
    .filter((date) => preferences.preferredDays.includes(weekdayOf(date)) && !realDates.has(date))
    .map((date) => ({
      id: `sessione-forecast-${focusExam.id}-${date}`,
      kind: 'sessione' as const,
      date,
      title: 'Sessione di studio',
      subtitle: `${focusExam.name} · ${plan.tasks.length} ${plan.tasks.length === 1 ? 'attività' : 'attività'}`,
      durationMinutes: plan.totalMinutes,
      refId: focusExam.id,
      editable: false,
    }));

  return [...realEvents, ...forecastEvents];
}

export type CalendarSourceData = {
  exams: Exam[];
  deadlines: Deadline[];
  lessons: Lesson[];
  tasks: PersonalTask[];
  courses: Course[];
  topics: Topic[];
  sessions: StudySession[];
  preferences: StudyPreferences;
};

/** Every event across every kind, for the given date range, sorted by date then time. */
export function buildEventsForRange(
  start: ISODate,
  end: ISODate,
  data: CalendarSourceData,
  today: ISODate,
): CalendarEvent[] {
  const events = [
    ...examEvents(data.exams, data.courses, start, end),
    ...deadlineEvents(data.deadlines, data.courses, start, end),
    ...lessonEvents(data.lessons, data.courses, start, end),
    ...taskEvents(data.tasks, start, end),
    ...studySessionEvents(data.exams, data.topics, data.sessions, data.preferences, start, end, today),
  ];

  return events.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return (a.startTime ?? '').localeCompare(b.startTime ?? '');
  });
}
