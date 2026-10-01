import type { AureyActionArgs, AureyActionType } from '@/features/aurey/aurey.types';
import { addExam, getCourses, getExams } from '@/services/semester.service';
import { ensureSessionForTopic, getSessions, rescheduleSession } from '@/services/sessions.service';
import { addTask } from '@/services/tasks.service';
import { addTopic, getTopics } from '@/services/topics.service';
import type { Course, Exam, ISODate, Topic } from '@/types';
import { fromISODate, toDisplayDate, toISODate } from '@/utils/date';

export type { AureyActionArgs, AureyActionType };

/**
 * Aurey's whitelist of proposable actions (item 2) — never a bigger set
 * than this, and never anything destructive (a hard constraint for this
 * version, not just a default). The model only ever sees/produces the
 * *human-readable* shape (`AureyActionArgs`, names not ids) — matching
 * those names against the student's real local records, and turning the
 * result into something safe to write, all happens here, client-side,
 * before any service call. The server never touches app storage at all.
 */
export type AureyResolvedAction =
  | { type: 'add_exam'; examName: string; date: ISODate; courseId: string; courseName: string }
  | { type: 'add_topic'; topicTitle: string; examId: string; examName: string }
  | { type: 'move_session'; sessionId: string; topicTitle: string; fromDate: ISODate; newDate: ISODate }
  | { type: 'start_session'; topicId: string; topicTitle: string; durationMinutes: number }
  | { type: 'create_reminder'; title: string; date: ISODate };

export type AureyActionResolution =
  | { status: 'resolved'; action: AureyResolvedAction; summary: string }
  | { status: 'unresolved'; type: AureyActionType; reason: string };

// --- Validation --------------------------------------------------------

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** The one gate every write goes through — a well-formed ISO string that is also a real calendar date. */
export function isValidISODate(value: unknown): value is ISODate {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = fromISODate(value);
  return parsed !== null && !Number.isNaN(parsed.getTime());
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Structural shape check on the raw args the server forwarded — this is NOT the real validation (that's per-field below), just "is this even shaped like the action it claims to be". */
export function isWellFormedActionArgs(value: unknown): value is AureyActionArgs {
  if (!value || typeof value !== 'object') return false;
  const raw = value as Record<string, unknown>;
  switch (raw.type) {
    case 'add_exam':
      return isNonEmptyString(raw.examName) && isNonEmptyString(raw.courseName) && isNonEmptyString(raw.date);
    case 'add_topic':
      return isNonEmptyString(raw.topicTitle) && isNonEmptyString(raw.examName);
    case 'move_session':
      return isNonEmptyString(raw.topicName) && isNonEmptyString(raw.newDate);
    case 'start_session':
      return (
        isNonEmptyString(raw.topicName) &&
        (raw.durationMinutes === undefined || typeof raw.durationMinutes === 'number')
      );
    case 'create_reminder':
      return isNonEmptyString(raw.title) && isNonEmptyString(raw.date);
    default:
      return false;
  }
}

// --- Name resolution -----------------------------------------------------

function bestMatch<T extends { id: string }>(
  candidates: T[],
  query: string,
  nameOf: (item: T) => string,
): T | null {
  const normalizedQuery = query.trim().toLowerCase();
  const exact = candidates.find((item) => nameOf(item).toLowerCase() === normalizedQuery);
  if (exact) return exact;
  const contains = candidates.filter(
    (item) => nameOf(item).toLowerCase().includes(normalizedQuery) || normalizedQuery.includes(nameOf(item).toLowerCase()),
  );
  return contains.length === 1 ? contains[0] : null;
}

/** Clamped to something a real study session can be, same range the rest of the app uses. */
function clampDurationMinutes(minutes: number | undefined): number {
  if (!minutes || !Number.isFinite(minutes)) return 25;
  return Math.min(180, Math.max(10, Math.round(minutes)));
}

/**
 * Turns the model's human-readable proposal into either a fully-resolved
 * action (real ids, validated dates) or an explanation of what couldn't be
 * matched — never a partial/best-guess write. All reads here are the same
 * local services every screen already uses.
 */
export async function resolveAureyAction(args: AureyActionArgs): Promise<AureyActionResolution> {
  switch (args.type) {
    case 'add_exam': {
      if (!isValidISODate(args.date)) {
        return { status: 'unresolved', type: args.type, reason: 'La data proposta non è valida.' };
      }
      const courses = await getCourses();
      const course = bestMatch<Course>(courses, args.courseName, (item) => item.name);
      if (!course) {
        return {
          status: 'unresolved',
          type: args.type,
          reason: `Non trovo un corso chiamato "${args.courseName}" tra quelli esistenti.`,
        };
      }
      return {
        status: 'resolved',
        action: {
          type: 'add_exam',
          examName: args.examName.trim(),
          date: args.date,
          courseId: course.id,
          courseName: course.name,
        },
        summary: `Aggiungere l'esame "${args.examName.trim()}" (${course.name}) il ${toDisplayDate(args.date)}`,
      };
    }

    case 'add_topic': {
      const exams = await getExams();
      const exam = bestMatch<Exam>(exams, args.examName, (item) => item.name);
      if (!exam) {
        return {
          status: 'unresolved',
          type: args.type,
          reason: `Non trovo un esame chiamato "${args.examName}" tra quelli esistenti.`,
        };
      }
      return {
        status: 'resolved',
        action: { type: 'add_topic', topicTitle: args.topicTitle.trim(), examId: exam.id, examName: exam.name },
        summary: `Aggiungere l'argomento "${args.topicTitle.trim()}" a ${exam.name}`,
      };
    }

    case 'move_session': {
      if (!isValidISODate(args.newDate)) {
        return { status: 'unresolved', type: args.type, reason: 'La nuova data proposta non è valida.' };
      }
      const [topics, sessions] = await Promise.all([getTopics(), getSessions()]);
      const topic = bestMatch<Topic>(topics, args.topicName, (item) => item.title);
      if (!topic) {
        return {
          status: 'unresolved',
          type: args.type,
          reason: `Non trovo un argomento chiamato "${args.topicName}".`,
        };
      }
      const session = sessions
        .filter((candidate) => candidate.topicId === topic.id && candidate.status === 'planned')
        .sort((a, b) => a.date.localeCompare(b.date))[0];
      if (!session) {
        return {
          status: 'unresolved',
          type: args.type,
          reason: `Non trovo una sessione pianificata su "${topic.title}" da spostare.`,
        };
      }
      return {
        status: 'resolved',
        action: {
          type: 'move_session',
          sessionId: session.id,
          topicTitle: topic.title,
          fromDate: session.date,
          newDate: args.newDate,
        },
        summary: `Spostare la sessione su "${topic.title}" dal ${toDisplayDate(session.date)} al ${toDisplayDate(args.newDate)}`,
      };
    }

    case 'start_session': {
      const topics = await getTopics();
      const topic = bestMatch<Topic>(topics, args.topicName, (item) => item.title);
      if (!topic) {
        return {
          status: 'unresolved',
          type: args.type,
          reason: `Non trovo un argomento chiamato "${args.topicName}".`,
        };
      }
      const durationMinutes = clampDurationMinutes(args.durationMinutes);
      return {
        status: 'resolved',
        action: { type: 'start_session', topicId: topic.id, topicTitle: topic.title, durationMinutes },
        summary: `Avviare una sessione di ${durationMinutes} minuti su "${topic.title}"`,
      };
    }

    case 'create_reminder': {
      if (!isValidISODate(args.date)) {
        return { status: 'unresolved', type: args.type, reason: 'La data proposta non è valida.' };
      }
      return {
        status: 'resolved',
        action: { type: 'create_reminder', title: args.title.trim(), date: args.date },
        summary: `Creare il promemoria "${args.title.trim()}" per il ${toDisplayDate(args.date)}`,
      };
    }
  }
}

// --- Execution -------------------------------------------------------------
//
// Every branch calls an existing service — never a direct storage write —
// exactly the functions the equivalent screen already uses.

export type AureyActionExecutionResult = {
  summary: string;
  /** Present only when the action can be safely, non-destructively reversed — see aurey-action-log.ts. */
  undo?: { kind: 'move_session'; sessionId: string; fromDate: ISODate } | { kind: 'create_reminder'; taskId: string };
  /** Where "Vedi" should navigate after the action — not every action has an obvious destination. */
  afterHref?: { pathname: string; params?: Record<string, string> };
};

export async function executeAureyAction(action: AureyResolvedAction): Promise<AureyActionExecutionResult> {
  switch (action.type) {
    case 'add_exam': {
      const exam = await addExam({ name: action.examName, date: action.date, courseId: action.courseId });
      return {
        summary: `Esame "${exam.name}" aggiunto.`,
        afterHref: { pathname: '/exam/[examId]', params: { examId: exam.id } },
      };
    }

    case 'add_topic': {
      const topic = await addTopic({ examId: action.examId, title: action.topicTitle });
      return {
        summary: `Argomento "${topic.title}" aggiunto a ${action.examName}.`,
        afterHref: { pathname: '/topic/[topicId]', params: { topicId: topic.id } },
      };
    }

    case 'move_session': {
      await rescheduleSession(action.sessionId, action.newDate);
      return {
        summary: `Sessione su "${action.topicTitle}" spostata al ${toDisplayDate(action.newDate)}.`,
        undo: { kind: 'move_session', sessionId: action.sessionId, fromDate: action.fromDate },
      };
    }

    case 'start_session': {
      const session = await ensureSessionForTopic({
        topicId: action.topicId,
        examId: (await findExamIdForTopic(action.topicId)) ?? '',
        title: `Ripassa ${action.topicTitle}`,
        date: toISODate(new Date()),
        durationMinutes: action.durationMinutes,
      });
      return {
        summary: `Sessione su "${action.topicTitle}" avviata.`,
        afterHref: { pathname: '/session/[sessionId]', params: { sessionId: session.id } },
      };
    }

    case 'create_reminder': {
      const task = await addTask({ title: action.title, date: action.date });
      return {
        summary: `Promemoria "${action.title}" creato per il ${toDisplayDate(action.date)}.`,
        undo: { kind: 'create_reminder', taskId: task.id },
      };
    }
  }
}

async function findExamIdForTopic(topicId: string): Promise<string | null> {
  const topics = await getTopics();
  return topics.find((topic) => topic.id === topicId)?.examId ?? null;
}

// --- "Modifica" — the pre-filled edit sheet for each action -----------------

export function buildAureyActionEditRoute(action: AureyResolvedAction): { pathname: string; params: Record<string, string> } {
  switch (action.type) {
    case 'add_exam':
      return {
        pathname: '/add/exam',
        params: { name: action.examName, date: action.date, courseId: action.courseId },
      };
    case 'add_topic':
      return { pathname: '/add/topic', params: { title: action.topicTitle, examId: action.examId } };
    case 'move_session':
      return {
        pathname: '/session/move/[sessionId]',
        params: { sessionId: action.sessionId, date: action.newDate },
      };
    case 'start_session':
      return {
        pathname: '/session/start/[topicId]',
        params: { topicId: action.topicId, minutes: String(action.durationMinutes) },
      };
    case 'create_reminder':
      return { pathname: '/add/task', params: { title: action.title, date: action.date } };
  }
}
