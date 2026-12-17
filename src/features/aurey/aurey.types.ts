/**
 * Aurey — Examly's own AI, not a generic chatbot bolted on. These types
 * are the whole shape of "a conversation with Aurey": what a message looks
 * like, where a thread lives, and what Aurey is allowed to know about the
 * student when it answers.
 */

export type AureyMessageRole = 'user' | 'assistant';

export type AureyMessageStatus = 'streaming' | 'done' | 'error';

/** A citation Aurey's reply can point back to — e.g. "Argomento: Generics". No UI reads this yet. */
export type AureySource = {
  label: string;
};

/**
 * Aurey's action whitelist (item 2) — the *only* five things she can ever
 * propose, and only ever as a proposal: the args below are what the model
 * returns (human-readable names, not real ids or confirmed writes). Never
 * anything destructive, by design, not just by omission.
 */
export type AureyActionType = 'add_exam' | 'add_topic' | 'move_session' | 'start_session' | 'create_reminder';

export type AureyActionArgs =
  | { type: 'add_exam'; examName: string; courseName: string; date: string }
  | { type: 'add_topic'; topicTitle: string; examName: string }
  | { type: 'move_session'; topicName: string; newDate: string }
  | { type: 'start_session'; topicName: string; durationMinutes?: number }
  | { type: 'create_reminder'; title: string; date: string };

/** A screen Aurey can point at for an app question (item 1) — the key, resolved to a real path by `aurey-app-routes.ts`. */
export type AureySuggestedRoute = {
  routeKey: string;
};

export type AureyMessage = {
  id: string;
  role: AureyMessageRole;
  content: string;
  /** ISO-8601 timestamp. */
  createdAt: string;
  status: AureyMessageStatus;
  sources?: AureySource[];
  /** A proposed action attached to this reply, awaiting "Conferma"/"Modifica" — never executed on its own. */
  action?: AureyActionArgs;
  /** A suggested screen attached to this reply, for an app/how-to question. */
  suggestedRoute?: AureySuggestedRoute;
};

/**
 * What a thread is "about". `'global'` is the one open-ended conversation
 * (reachable from anywhere); an exam, topic or session scope keeps a separate,
 * focused thread so asking about Analisi I doesn't drag in Reti di
 * Calcolatori's history.
 */
export type AureyThreadScope = 'global' | { examId: string } | { sessionId: string } | { topicId: string };

export type AureyThread = {
  id: string;
  scope: AureyThreadScope;
  messages: AureyMessage[];
  /** ISO-8601 timestamp of the last message. */
  updatedAt: string;
};

/** Where in the app the student opened Aurey from — free text, not a full route. */
export type AureyScreenContext = {
  /** e.g. "home", "esame", "argomento", "sessione", "planner", "quiz". */
  screen: string;
  examId?: string;
  topicId?: string;
  sessionId?: string;
};

/**
 * Everything Aurey is allowed to reason about for one exchange — always a
 * small, purpose-built projection of the student's data, never the raw
 * exams/topics/sessions arrays and never the whole local database. Built by
 * `aurey-context.ts`, sent to the backend as-is; the backend never receives
 * more than this.
 */
export type AureyContext = {
  screen: AureyScreenContext;
  /** The exam Aurey should ground answers on, if one is currently focal (the nearest upcoming exam overall). */
  focusExam: { id: string; name: string; daysLeft: number } | null;
  /** The exam actually being viewed (`screen.examId`) — distinct from `focusExam`, which is the nearest exam regardless of what's on screen. Used to name the exam correctly in a quick-chip like "Da dove inizio con [esame]?". */
  viewedExam: { id: string; name: string; daysLeft: number } | null;
  /** The single topic in view, when the student opened Aurey from a topic/session screen. */
  activeTopic: { id: string; title: string; masteryPercent: number } | null;
  /** The study session in progress (`screen.sessionId`) — its own goal/title and duration, distinct from `activeTopic`. */
  activeSession: { id: string; title: string; durationMinutes: number } | null;
  /** Weakest topics for the focus exam, weakest first. */
  weakestTopics: { title: string; masteryPercent: number }[];
  skippedSessionsCount: number;
  dailyMinutesBudget: number | null;
  /** Titles of today's planned tasks — "il piano di oggi". */
  todaysPlan: string[];
};
