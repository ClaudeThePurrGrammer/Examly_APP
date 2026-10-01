import type { Exam, Topic } from '@/types';

/**
 * Turns "un'ora su Analisi, solo le cose che non so, salta Fourier" into
 * constraints the deterministic planner already understands.
 *
 * Why it's a parser and not a prompt: `deterministic-plan.ts` decides which
 * topics and how many minutes, locally and reproducibly, and the model only
 * writes the prose around that decision (see `AIService`'s cost-control
 * rule). Handing the selection to a model because the student typed a
 * sentence would quietly undo that. So the sentence steers the engine
 * through a fixed, inspectable set of levers instead — and whatever this
 * can't read is reported back as ignored rather than silently absorbed.
 *
 * Everything here is pure: same text and same semester in, same request out.
 */

export type PlanEmphasis = 'weak' | 'review';

export type PlanRequest = {
  /** Plan against this exam instead of the nearest one. */
  examId: string | null;
  /** Overrides the time chips. */
  minutes: number | null;
  /** `weak` pushes the least-mastered topics up, `review` the consolidated ones. */
  emphasis: PlanEmphasis | null;
  /** Topics the student asked to leave out of this plan. */
  excludedTopicIds: string[];
  /** What was understood, in the student's terms — shown back on the screen. */
  understood: string[];
  /** True when the text said something but none of it mapped to a lever. */
  nothingUnderstood: boolean;
};

export const EMPTY_PLAN_REQUEST: PlanRequest = {
  examId: null,
  minutes: null,
  emphasis: null,
  excludedTopicIds: [],
  understood: [],
  nothingUnderstood: false,
};

/** Lowercase, unaccented, punctuation flattened — so "un'ora" and "Analisi" match. */
function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Same as `normalize`, but the decimal separator inside a number survives.
 * `normalize` flattens it, which turned "1,5 ore" into "1 5 ore" and made
 * the minute parser read five hours.
 */
function normalizeKeepingDecimals(value: string): string {
  return normalize(value.replace(/(\d)[.,](\d)/g, '$1DECIMAL$2')).replace(/decimal/g, '.');
}

const WORD_NUMBERS: Record<string, number> = {
  mezza: 0.5,
  mezz: 0.5,
  un: 1,
  una: 1,
  uno: 1,
  due: 2,
  tre: 3,
  quattro: 4,
};

/**
 * Minutes, from the shapes people actually type: "45 min", "1h", "1,5 ore",
 * "un'ora e mezza", "mezz'ora", "due ore". Anything over four hours is a typo
 * or bravado, so it's clamped rather than honored.
 */
export function parseMinutesFromText(text: string): number | null {
  const normalized = normalizeKeepingDecimals(text);
  const explicitMinutes = /(\d{1,3})\s*(?:min|minuti|minuto)\b/.exec(normalized);
  if (explicitMinutes) return clampMinutes(Number(explicitMinutes[1]));

  const digitHours = /(\d{1,2})(?:\.(\d))?\s*(?:h|ore|ora)\b/.exec(normalized);
  if (digitHours) {
    const whole = Number(digitHours[1]);
    const fraction = digitHours[2] ? Number(digitHours[2]) / 10 : 0;
    return clampMinutes(Math.round((whole + fraction) * 60));
  }

  const wordHours = /\b(mezz|mezza|un|una|uno|due|tre|quattro)\s*(?:ora|ore|h)\b/.exec(normalized);
  if (wordHours) {
    let hours = WORD_NUMBERS[wordHours[1]] ?? 1;
    // "un'ora e mezza" — the half only counts when a whole hour precedes it.
    if (hours >= 1 && /\be\s+mezz(?:a|o)?\b/.test(normalized)) hours += 0.5;
    return clampMinutes(Math.round(hours * 60));
  }

  return null;
}

function clampMinutes(value: number): number | null {
  if (!Number.isFinite(value) || value < 5) return null;
  return Math.min(240, Math.round(value));
}

const WEAK_HINTS = [
  'debol',
  'indietro',
  'non so',
  'non ho capito',
  'difficil',
  'peggio',
  'da zero',
  'mi mancano',
  'piu difficil',
  'in ritardo',
];

const REVIEW_HINTS = [
  'ripass',
  'ripet',
  'consolid',
  'rivedere',
  'rivedo',
  'gia stud',
  'gia fatt',
  'manten',
  'rinfresc',
];

/** Phrases that introduce something to leave out: "senza X", "tranne X". */
const EXCLUSION_LEADS = ['senza', 'tranne', 'eccetto', 'evita', 'evitando', 'salta', 'saltando', 'niente', 'no'];

/**
 * A topic counts as excluded when an exclusion word appears shortly before
 * its title. The window is deliberately short — "salta Fourier" excludes,
 * "salta la pausa e ripassa Fourier" doesn't.
 */
function findExcludedTopics(normalized: string, topics: Topic[]): Topic[] {
  const excluded: Topic[] = [];

  for (const topic of topics) {
    const title = normalize(topic.title);
    if (title.length < 3) continue;

    const at = normalized.indexOf(title);
    if (at < 0) continue;

    const before = normalized.slice(Math.max(0, at - 24), at);
    if (EXCLUSION_LEADS.some((lead) => new RegExp(`\\b${lead}\\b`).test(before))) {
      excluded.push(topic);
    }
  }

  return excluded;
}

function findExam(normalized: string, exams: Exam[]): Exam | null {
  // Longest name first: "Analisi Matematica II" should win over "Analisi".
  const byLength = [...exams].sort((a, b) => b.name.length - a.name.length);
  for (const exam of byLength) {
    const name = normalize(exam.name);
    if (name.length >= 3 && normalized.includes(name)) return exam;
  }

  // Nobody types the full name. "Analisi", "Reti", "Programmazione" are how
  // students refer to their exams, so a single distinctive word is enough —
  // but only while it points at exactly one exam. With "Analisi I" and
  // "Analisi II" both in the semester, "analisi" names neither, and asking
  // is better than guessing.
  const wordsByExam = exams.map((exam) => ({
    exam,
    words: normalize(exam.name)
      .split(' ')
      .filter((word) => word.length >= 4),
  }));

  let match: Exam | null = null;
  for (const { exam, words } of wordsByExam) {
    const hit = words.some((word) => new RegExp(`\\b${word}\\b`).test(normalized));
    if (!hit) continue;
    if (match && match.id !== exam.id) return null;
    match = exam;
  }

  return match;
}

export function parsePlanRequest(
  text: string,
  semester: { exams: Exam[]; topics: Topic[] },
): PlanRequest {
  const trimmed = text.trim();
  if (trimmed.length === 0) return EMPTY_PLAN_REQUEST;

  const normalized = normalize(trimmed);
  const understood: string[] = [];

  const exam = findExam(normalized, semester.exams);
  if (exam) understood.push(exam.name);

  const minutes = parseMinutesFromText(trimmed);
  if (minutes !== null) understood.push(`${minutes} min`);

  const weak = WEAK_HINTS.some((hint) => normalized.includes(hint));
  const review = REVIEW_HINTS.some((hint) => normalized.includes(hint));
  // Both at once is a contradiction, not a combination: "weak" is the more
  // specific ask, so it wins and the other is simply not claimed.
  const emphasis: PlanEmphasis | null = weak ? 'weak' : review ? 'review' : null;
  if (emphasis === 'weak') understood.push('argomenti più deboli');
  if (emphasis === 'review') understood.push('ripasso');

  // Only topics of the exam being planned can be excluded — a topic from
  // another exam was never going to be in this plan anyway.
  const candidateTopics = exam
    ? semester.topics.filter((topic) => topic.examId === exam.id)
    : semester.topics;
  const excluded = findExcludedTopics(normalized, candidateTopics);
  for (const topic of excluded) understood.push(`senza ${topic.title}`);

  return {
    examId: exam?.id ?? null,
    minutes,
    emphasis,
    excludedTopicIds: excluded.map((topic) => topic.id),
    understood,
    nothingUnderstood: understood.length === 0,
  };
}

/**
 * One line for the "cosa ho considerato" list, naming what the student
 * asked for in their own terms. Empty when they asked for nothing, so the
 * list never grows a filler row.
 */
export function describeRequest(request: PlanRequest | null): string[] {
  if (!request || request.understood.length === 0) return [];
  return [`Hai chiesto: ${request.understood.join(' · ')}.`];
}
