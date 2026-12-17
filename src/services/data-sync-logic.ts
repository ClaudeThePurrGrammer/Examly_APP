import type {
  Course,
  Deadline,
  Exam,
  Lesson,
  MasteryLevel,
  PersonalTask,
  QuizAttempt,
  StudySession,
  Topic,
  Weekday,
} from '@/types';

/**
 * Pure mapping between the semester data kept on the phone and the rows of the Supabase tables.
 * No network, no storage and no hashing here (the id mapping is passed in), so it can be tested.
 *
 * The database is stricter than the phone: ids are uuids, children must point at an existing parent,
 * and every table has CHECK constraints. A row that would break one of them is DROPPED from the upload
 * rather than failing the whole batch; the phone keeps it, only the copy on the account misses it.
 */

export type LocalData = {
  courses: Course[];
  exams: Exam[];
  topics: Topic[];
  deadlines: Deadline[];
  lessons: Lesson[];
  tasks: PersonalTask[];
  sessions: StudySession[];
  quizAttempts: QuizAttempt[];
};

export const EMPTY_DATA: LocalData = {
  courses: [],
  exams: [],
  topics: [],
  deadlines: [],
  lessons: [],
  tasks: [],
  sessions: [],
  quizAttempts: [],
};

/** Rows per table, in the order they must be uploaded (parents first). */
export type ServerRows = {
  courses: Record<string, unknown>[];
  exams: Record<string, unknown>[];
  topics: Record<string, unknown>[];
  deadlines: Record<string, unknown>[];
  lessons: Record<string, unknown>[];
  personal_tasks: Record<string, unknown>[];
  study_sessions: Record<string, unknown>[];
  quiz_attempts: Record<string, unknown>[];
};

export const TABLE_ORDER = [
  'courses',
  'exams',
  'topics',
  'deadlines',
  'lessons',
  'personal_tasks',
  'study_sessions',
  'quiz_attempts',
] as const;

export type TableName = (typeof TABLE_ORDER)[number];

const LOCAL_KEY: Record<TableName, keyof LocalData> = {
  courses: 'courses',
  exams: 'exams',
  topics: 'topics',
  deadlines: 'deadlines',
  lessons: 'lessons',
  personal_tasks: 'tasks',
  study_sessions: 'sessions',
  quiz_attempts: 'quizAttempts',
};

/**
 * Server ids that must survive the "delete what the phone no longer has" step: ALL local ids, not just
 * the rows that passed validation. A local row dropped from the upload (invalid) still exists on the
 * phone, so its older copy on the account must not be deleted.
 */
export function keepIds(data: LocalData, uuid: (id: string) => string): Record<TableName, Set<string>> {
  return Object.fromEntries(
    TABLE_ORDER.map((table) => [table, new Set(data[LOCAL_KEY[table]].map((item) => uuid(item.id)))]),
  ) as Record<TableName, Set<string>>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

export const isUuid = (id: string): boolean => UUID.test(id);

/** Every local id in the data, so the caller can map them all to uuids in one go. */
export function collectIds(data: LocalData): string[] {
  const ids = new Set<string>();
  for (const list of Object.values(data) as { id: string }[][]) for (const item of list) ids.add(item.id);
  return [...ids];
}

const day = (value: unknown): value is string => typeof value === 'string' && DAY.test(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const int = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;

export function toServerRows(data: LocalData, userId: string, uuid: (id: string) => string): ServerRows {
  const rows: ServerRows = {
    courses: [],
    exams: [],
    topics: [],
    deadlines: [],
    lessons: [],
    personal_tasks: [],
    study_sessions: [],
    quiz_attempts: [],
  };
  const withUser = <T extends Record<string, unknown>>(row: T) => ({ ...row, user_id: userId });

  const courseIds = new Set<string>();
  for (const c of data.courses) {
    if (!text(c.name)) continue;
    courseIds.add(c.id);
    rows.courses.push(withUser({ id: uuid(c.id), name: c.name.trim() }));
  }

  const examIds = new Set<string>();
  for (const e of data.exams) {
    if (!text(e.name) || !day(e.date) || !courseIds.has(e.courseId)) continue;
    examIds.add(e.id);
    rows.exams.push(
      withUser({
        id: uuid(e.id),
        course_id: uuid(e.courseId),
        name: e.name.trim(),
        date: e.date,
        credits: int(e.credits, 1, 30) ? e.credits : null,
      }),
    );
  }

  const topicIds = new Set<string>();
  for (const t of data.topics) {
    if (!text(t.title) || !examIds.has(t.examId)) continue;
    topicIds.add(t.id);
    rows.topics.push(
      withUser({
        id: uuid(t.id),
        exam_id: uuid(t.examId),
        title: t.title.trim(),
        weight: typeof t.weight === 'number' && t.weight >= 0 ? t.weight : 0.25,
        mastery: int(t.mastery, 0, 4) ? t.mastery : 0,
        notes: typeof t.notes === 'string' ? t.notes : '',
        notes_updated_at: t.notesUpdatedAt ?? null,
      }),
    );
  }

  for (const d of data.deadlines) {
    if (!text(d.title) || !day(d.date)) continue;
    rows.deadlines.push(
      withUser({
        id: uuid(d.id),
        course_id: d.courseId && courseIds.has(d.courseId) ? uuid(d.courseId) : null,
        title: d.title.trim(),
        date: d.date,
      }),
    );
  }

  for (const l of data.lessons) {
    if (!courseIds.has(l.courseId) || !int(l.weekday, 0, 6)) continue;
    if (!CLOCK.test(l.startTime) || !CLOCK.test(l.endTime) || l.endTime <= l.startTime) continue;
    rows.lessons.push(
      withUser({
        id: uuid(l.id),
        course_id: uuid(l.courseId),
        weekday: l.weekday,
        start_time: l.startTime,
        end_time: l.endTime,
        location: l.location ?? null,
      }),
    );
  }

  for (const t of data.tasks) {
    if (!text(t.title) || !day(t.date)) continue;
    rows.personal_tasks.push(
      withUser({ id: uuid(t.id), title: t.title.trim(), date: t.date, done: Boolean(t.done) }),
    );
  }

  for (const s of data.sessions) {
    if (!topicIds.has(s.topicId) || !day(s.date) || !int(s.durationMinutes, 1, 1440)) continue;
    if (s.status !== 'planned' && s.status !== 'done' && s.status !== 'skipped') continue;
    const done = s.status === 'done';
    rows.study_sessions.push(
      withUser({
        id: uuid(s.id),
        topic_id: uuid(s.topicId),
        title: typeof s.title === 'string' ? s.title : '',
        date: s.date,
        duration_minutes: s.durationMinutes,
        status: s.status,
        // The database ties these two to "done": a rating only on a done session, and a done session
        // always has its completion time.
        rating: done && int(s.rating, 1, 5) ? s.rating : null,
        actual_minutes: int(s.actualMinutes, 0, 1_000_000) ? s.actualMinutes : null,
        completed_at: done ? (s.completedAt ?? `${s.date}T12:00:00.000Z`) : null,
      }),
    );
  }

  for (const q of data.quizAttempts) {
    if (!topicIds.has(q.topicId) || !int(q.questionCount, 1, 50)) continue;
    if (!int(q.correctCount, 0, q.questionCount)) continue;
    if (!int(q.masteryBefore, 0, 4) || !int(q.masteryAfter, 0, 4)) continue;
    rows.quiz_attempts.push(
      withUser({
        id: uuid(q.id),
        topic_id: uuid(q.topicId),
        question_count: q.questionCount,
        correct_count: q.correctCount,
        mastery_before: q.masteryBefore,
        mastery_after: q.masteryAfter,
        created_at: q.createdAt,
      }),
    );
  }

  return rows;
}

type Row = Record<string, unknown>;
export type ServerData = Record<TableName, Row[]>;

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown, fallback = 0): number => (typeof v === 'number' ? v : fallback);

/** The phone's data from what the account holds. Server uuids become the local ids. */
export function fromServerRows(server: ServerData): LocalData {
  const topicsByExam = new Map<string, string[]>();
  const topicToExam = new Map<string, string>();
  const topics: Topic[] = server.topics.map((t) => {
    const examId = str(t.exam_id);
    topicToExam.set(str(t.id), examId);
    topicsByExam.set(examId, [...(topicsByExam.get(examId) ?? []), str(t.id)]);
    return {
      id: str(t.id),
      examId,
      title: str(t.title),
      weight: num(t.weight, 0.25),
      mastery: num(t.mastery) as MasteryLevel,
      notes: str(t.notes),
      ...(t.notes_updated_at ? { notesUpdatedAt: str(t.notes_updated_at) } : {}),
    };
  });

  return {
    courses: server.courses.map((c) => ({ id: str(c.id), name: str(c.name) })),
    exams: server.exams.map((e) => ({
      id: str(e.id),
      name: str(e.name),
      courseId: str(e.course_id),
      date: str(e.date),
      ...(typeof e.credits === 'number' ? { credits: e.credits } : {}),
      topicIds: topicsByExam.get(str(e.id)) ?? [],
    })),
    topics,
    deadlines: server.deadlines.map((d) => ({
      id: str(d.id),
      title: str(d.title),
      date: str(d.date),
      ...(d.course_id ? { courseId: str(d.course_id) } : {}),
    })),
    lessons: server.lessons.map((l) => ({
      id: str(l.id),
      courseId: str(l.course_id),
      weekday: num(l.weekday) as Weekday,
      startTime: str(l.start_time).slice(0, 5),
      endTime: str(l.end_time).slice(0, 5),
      ...(l.location ? { location: str(l.location) } : {}),
    })),
    tasks: server.personal_tasks.map((t) => ({
      id: str(t.id),
      title: str(t.title),
      date: str(t.date),
      done: Boolean(t.done),
    })),
    sessions: server.study_sessions
      .filter((s) => topicToExam.has(str(s.topic_id)))
      .map((s) => ({
        id: str(s.id),
        topicId: str(s.topic_id),
        examId: topicToExam.get(str(s.topic_id)) ?? '',
        title: str(s.title),
        date: str(s.date),
        durationMinutes: num(s.duration_minutes),
        status: str(s.status) as StudySession['status'],
        ...(s.completed_at ? { completedAt: str(s.completed_at) } : {}),
        ...(typeof s.actual_minutes === 'number' ? { actualMinutes: s.actual_minutes } : {}),
        ...(typeof s.rating === 'number' ? { rating: s.rating as StudySession['rating'] } : {}),
      })),
    quizAttempts: server.quiz_attempts.map((q) => ({
      id: str(q.id),
      topicId: str(q.topic_id),
      questionCount: num(q.question_count),
      correctCount: num(q.correct_count),
      masteryBefore: num(q.mastery_before) as MasteryLevel,
      masteryAfter: num(q.mastery_after) as MasteryLevel,
      createdAt: str(q.created_at),
    })),
  };
}
