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
  /** The student's picture, when they have chosen one; absent = the default glass tile. */
  avatar?: AvatarChoice;
};

/**
 * Colour (an `AvatarPalette` id) and symbol (an icon name) of the profile picture; null symbol = initials.
 * `photo` is the NAME of a file in the app's document folder; when it is there it is drawn instead.
 */
export type AvatarChoice = {
  color: string;
  symbol: string | null;
  photo?: string;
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
  /** ISO datetime of the last notes save — apart from mastery changes, so "Salvato" means the notes. */
  notesUpdatedAt?: string;
  /** Hours to learn it from scratch, when it came from a course programme. Not synced yet. */
  estimatedHours?: number;
};

/** One finished quiz. Its existence is what makes a topic "verificato". */
export type QuizAttempt = {
  id: ID;
  topicId: ID;
  questionCount: number;
  correctCount: number;
  masteryBefore: MasteryLevel;
  masteryAfter: MasteryLevel;
  createdAt: string;
};

/** How well the student recalled a flashcard; maps onto SM-2 quality in `spaced-repetition.ts`. */
export type ReviewGrade = 'again' | 'hard' | 'good' | 'easy';

/** Per-card scheduling state (SM-2). */
export type SrsState = {
  ease: number;
  intervalDays: number;
  repetitions: number;
  dueDate: ISODate;
};

export type Deck = {
  id: ID;
  /** Topic the cards belong to, so due cards can feed that topic's mastery and the daily plan. */
  topicId?: ID;
  /** Set when the cards were generated from a material. */
  materialId?: ID;
  title: string;
  createdAt: string;
};

export type Flashcard = SrsState & {
  id: ID;
  deckId: ID;
  front: string;
  back: string;
  explanation?: string;
  lastReviewedAt?: string;
  createdAt: string;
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
  /**
   * ISO datetime of completion. The streak counts this day, not `date`,
   * which moves with every reschedule. Absent on sessions saved before v2.
   */
  completedAt?: string;
  /** Minutes actually studied, from the timer; without it, `durationMinutes` stands in. */
  actualMinutes?: number;
  /** "Quanto ti senti sicuro?" — only on a done session (DB check). */
  rating?: 1 | 2 | 3 | 4 | 5;
};

/** 1 = introduttivo … 5 = molto avanzato, same scale as the database. */
export type MaterialDifficulty = 1 | 2 | 3 | 4 | 5;

export type MaterialAnalysis = {
  summary: string;
  /** "Argomenti chiave". */
  suggestedTopics: string[];
  estimatedDifficulty: MaterialDifficulty;
};

/** What the student gave us before it became Markdown. */
export type MaterialFormat = 'text' | 'pdf' | 'image' | 'word' | 'powerpoint' | 'link';

/** Study material the student added. Whatever its origin, `sourceText` is Markdown the AI can read. */
export type Material = {
  id: ID;
  title: string;
  kind: 'text';
  /** Original format; unset on materials saved before conversion existed (= pasted text). */
  format?: MaterialFormat;
  /** File name or link the Markdown came from. */
  sourceName?: string;
  sourceText: string;
  examId?: ID;
  topicId?: ID;
  /** Saved whole or not at all, never half (DB check). */
  analysis?: MaterialAnalysis;
  createdAt: string;
  /** Unset = "da riordinare" on Home. */
  organizedAt?: string;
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

/** How Aurey's mark looks ("Personalizza Aurey"). Stored on its own key, so older builds are unaffected. */
export type AureyMarkVariant = 'filo' | 'scintilla' | 'fumetto' | 'alba';

/** Everything the onboarding collects before the first plan is built. */
export type SemesterSetup = {
  profile: StudentProfile;
  courses: Course[];
  exams: Exam[];
  deadlines: Deadline[];
};
