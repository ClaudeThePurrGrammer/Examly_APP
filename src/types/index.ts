/**
 * Domain vocabulary for Examly, following the product flow:
 * Calendario → Esami → Argomenti → Piano di studio → Progresso.
 */

export type ID = string;

/** ISO-8601 date, `YYYY-MM-DD`. */
export type ISODate = string;

/** Who the student is and where they study. */
export type StudentProfile = {
  name: string;
  university: string;
  /** Corso di studi, e.g. "Ingegneria Informatica". */
  degree: string;
};

export type Course = {
  id: ID;
  name: string;
};

export type Exam = {
  id: ID;
  name: string;
  /** Course the exam belongs to. */
  courseId: ID;
  date: ISODate;
  credits?: number;
  topicIds: ID[];
};

/** A dated commitment that is not an exam: consegna, laboratorio, progetto. */
export type Deadline = {
  id: ID;
  title: string;
  date: ISODate;
  courseId?: ID;
};

/** Self-reported mastery of a topic, 0 = untouched, 4 = solid. */
export type MasteryLevel = 0 | 1 | 2 | 3 | 4;

export type Topic = {
  id: ID;
  examId: ID;
  title: string;
  /** Relative weight in the exam, used to prioritise the study plan. */
  weight: number;
  mastery: MasteryLevel;
  /** Free-text notes the student keeps on this topic. */
  notes: string;
};

/** A recurring weekly lecture — the calendar's "lezione" event kind. */
export type Lesson = {
  id: ID;
  courseId: ID;
  weekday: Weekday;
  /** "HH:MM", 24h. */
  startTime: string;
  endTime: string;
  location?: string;
};

/** A one-off, student-defined commitment — distinct from a course Deadline. */
export type PersonalTask = {
  id: ID;
  title: string;
  date: ISODate;
  done: boolean;
};

export type StudySessionStatus = 'planned' | 'done' | 'skipped';

export type StudySession = {
  id: ID;
  topicId: ID;
  examId: ID;
  /** e.g. "Ripassa i Generics" — the task text shown in the focus screen. */
  title: string;
  date: ISODate;
  durationMinutes: number;
  status: StudySessionStatus;
};

export type StudyPlan = {
  id: ID;
  generatedAt: string;
  sessions: StudySession[];
};

export type ExamProgress = {
  examId: ID;
  /** 0–1. */
  completion: number;
  averageMastery: number;
  daysLeft: number;
};

/** 0 = domenica … 6 = sabato, matching `Date.prototype.getDay()`. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** What the planner optimises for. */
export type StudyPriority = 'voti-alti' | 'superare-tutti' | 'recupero' | 'equilibrio';

export type StudyPreferences = {
  /** Minutes the student can realistically study on a study day. */
  dailyMinutes: number;
  preferredDays: Weekday[];
  /** Date by which everything should be ready — usually the session's end. */
  targetDate: ISODate | null;
  priority: StudyPriority;
};

/** Everything the onboarding collects before the first plan is built. */
export type SemesterSetup = {
  profile: StudentProfile;
  courses: Course[];
  exams: Exam[];
  deadlines: Deadline[];
};
