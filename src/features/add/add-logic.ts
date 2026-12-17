import type { ISODate } from '@/types';
import { daysUntil, fromISODate, isValidTime } from '@/utils/date';

/**
 * Pure rules behind the "Aggiungi" / "Modifica" sheets. They live apart from
 * the components so the ring, the helper line and the preview card are all
 * derived from one list of requirements instead of three hand-kept copies.
 */

export type RequirementField = 'name' | 'date' | 'time' | 'course';

/** `save` is the write itself failing, not a missing field. */
export type GateError = { field: RequirementField | 'save'; message: string } | null;

export type Requirement = {
  /** Which control the error line (and the shake, for `name`) belongs to. */
  field: RequirementField;
  ok: boolean;
  /** Fragment for the helper line: "Ti manca <missing>." */
  missing: string;
  /** Error shown under the field when Salva is pressed anyway. */
  message: string;
  /** Ring share. Defaults to 1 when ok, 0 otherwise, out of 1 — a time range owns two. */
  done?: number;
  of?: number;
};

export type Summary = {
  valid: boolean;
  /** 0–1: how much of the ring is closed. */
  ring: number;
  missing: string[];
  first: Requirement | null;
};

export function summarize(requirements: Requirement[]): Summary {
  let total = 0;
  let got = 0;
  for (const requirement of requirements) {
    total += requirement.of ?? 1;
    got += requirement.done ?? (requirement.ok ? 1 : 0);
  }
  const failing = requirements.filter((requirement) => !requirement.ok);
  return {
    valid: failing.length === 0,
    ring: total === 0 ? 0 : got / total,
    missing: failing.map((requirement) => requirement.missing),
    first: failing[0] ?? null,
  };
}

/**
 * The line above Salva. `dirty` is `null` when creating; when editing it says
 * whether anything differs from what was loaded, so an untouched form reads
 * "Nessuna modifica." and the button stays quiet.
 */
export function helperLine(summary: Summary, dirty: boolean | null = null): { text: string; good: boolean } {
  if (!summary.valid) return { text: `Ti manca ${summary.missing.join(' e ')}.`, good: false };
  if (dirty === null) return { text: 'Tutto pronto.', good: true };
  return dirty ? { text: 'Modifiche da salvare.', good: true } : { text: 'Nessuna modifica.', good: false };
}

/** True when any key of `current` differs from `initial`. */
export function isDirty<T extends object>(current: T, initial: T): boolean {
  return (Object.keys(current) as (keyof T)[]).some((key) => current[key] !== initial[key]);
}

// --- Requirements ----------------------------------------------------------

export function nameRequirement(value: string, missing: string, message: string): Requirement {
  return { field: 'name', ok: value.trim().length > 0, missing, message };
}

export function dateRequirement(value: ISODate | null, message: string): Requirement {
  return { field: 'date', ok: value !== null, missing: 'la data', message };
}

// --- Gate (pure parts of `useAddGate`) -------------------------------------

/** The error a Salva press on an incomplete sheet shows: the first failing requirement. */
export function gateErrorFor(summary: Summary): GateError {
  if (summary.valid || !summary.first) return null;
  return { field: summary.first.field, message: summary.first.message };
}

/** Typing in the name only dismisses a name error. */
export function dismissNameError(current: GateError): GateError {
  return current?.field === 'name' ? null : current;
}

/**
 * The lesson's time error stays live once Salva has been pressed (`attempts`
 * > 0): it follows the current form on every change until it is valid, rather
 * than vanishing on the first edit while "fine <= inizio" is still wrong.
 */
export function liveTimeError(summary: Summary, attempts: number): string | null {
  if (attempts === 0 || summary.first?.field !== 'time') return null;
  return summary.first.message;
}

export type SaveGuard = { busy: boolean };

/**
 * Runs a write once. A success leaves the guard closed (the confirmation is
 * up and the form underneath must not write again); a failure reopens it.
 */
export async function guardedSave(
  guard: SaveGuard,
  action: () => Promise<void>,
): Promise<'saved' | 'failed' | 'skipped'> {
  if (guard.busy) return 'skipped';
  guard.busy = true;
  try {
    await action();
    return 'saved';
  } catch {
    guard.busy = false;
    return 'failed';
  }
}

// --- Preview card ----------------------------------------------------------

export type PreviewTone = 'neutral' | 'accent' | 'warm';

export type PreviewModel = {
  tone: PreviewTone;
  /** Big line of the 52 pt tile: a day number, initials, a percentage… */
  tileMain: string;
  /** Small caps line under it (month); absent for tiles that only carry `tileMain`. */
  tileSub?: string;
  title: string;
  /** True while `title` is the placeholder, so it is drawn muted. */
  placeholder: boolean;
  sub: string;
  /** Right-hand pill. */
  pill?: string;
  pillTone: PreviewTone;
};

const MONTHS = [
  'gennaio',
  'febbraio',
  'marzo',
  'aprile',
  'maggio',
  'giugno',
  'luglio',
  'agosto',
  'settembre',
  'ottobre',
  'novembre',
  'dicembre',
];
const WEEKDAYS = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];

/** "sabato 17 ottobre" — the preview's long date. */
export function longDateLabel(value: ISODate): string {
  const date = fromISODate(value);
  if (!date) return value;
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** "oggi", "domani", "scaduta", "tra 12 gg" — the pill beside a dated preview. */
export function countdownLabel(days: number): string {
  if (days === 0) return 'oggi';
  if (days === 1) return 'domani';
  if (days < 0) return 'scaduta';
  return `tra ${days} gg`;
}

/** The tile of a dated preview: day number over a three-letter month, or a dash and "DATA". */
export function dateTile(value: ISODate | null): { tileMain: string; tileSub: string } {
  const date = value ? fromISODate(value) : null;
  if (!date) return { tileMain: '—', tileSub: 'DATA' };
  return { tileMain: String(date.getDate()), tileSub: MONTHS[date.getMonth()].slice(0, 3).toUpperCase() };
}

/** "Programmazione II" → "PI"; one word → its first two letters. */
export function courseInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '·';
  const first = words[0];
  return ((first[0] ?? '') + (words[1] ? words[1][0] : (first[1] ?? ''))).toUpperCase();
}

/** "2 h", "1 h 30", "45 min" between two HH:MM strings; empty when either is missing or reversed. */
export function durationLabel(start: string, end: string): string {
  if (!isValidTime(start) || !isValidTime(end)) return '';
  const toMinutes = (value: string) => {
    const [hours, minutes] = value.split(':').map(Number);
    return hours * 60 + minutes;
  };
  const total = toMinutes(end) - toMinutes(start);
  if (total <= 0) return '';
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest}`;
}

export function examPreview(
  input: { name: string; date: ISODate | null; courseName: string | null },
  today = new Date(),
): PreviewModel {
  const title = input.name.trim();
  const { tileMain, tileSub } = dateTile(input.date);
  const days = input.date ? daysUntil(input.date, today) : null;
  const when = input.date ? longDateLabel(input.date) : '';
  return {
    tone: input.date ? 'accent' : 'neutral',
    tileMain,
    tileSub,
    title: title || 'Nome dell’esame',
    placeholder: title === '',
    sub: input.courseName ? input.courseName + (when ? ` · ${when}` : '') : '',
    pill: days === null ? undefined : countdownLabel(days),
    pillTone: 'accent',
  };
}

export function coursePreview(input: { name: string }): PreviewModel {
  const title = input.name.trim();
  return {
    tone: title ? 'accent' : 'neutral',
    tileMain: courseInitials(title),
    title: title || 'Nome del corso',
    placeholder: title === '',
    sub: '0 esami · 0 argomenti',
    pillTone: 'accent',
  };
}

export function topicPreview(input: { title: string; examName: string | null }): PreviewModel {
  const title = input.title.trim();
  return {
    tone: 'accent',
    tileMain: '0%',
    title: title || 'Nome dell’argomento',
    placeholder: title === '',
    sub: input.examName ?? '',
    pill: 'Da verificare',
    pillTone: 'neutral',
  };
}

/**
 * Scadenza and promemoria share a shape: a warm dated tile and a countdown
 * pill. The promemoria wording ("cosa fare", "Promemoria · data") follows
 * CalendarioEvento, the canonical board; AggiungiPromemoria words it
 * differently and loses.
 */
export function datedPreview(
  input: {
    title: string;
    date: ISODate | null;
    placeholder: string;
    label: string;
    courseName?: string | null;
  },
  today = new Date(),
): PreviewModel {
  const title = input.title.trim();
  const { tileMain, tileSub } = dateTile(input.date);
  const days = input.date ? daysUntil(input.date, today) : null;
  const when = input.date ? longDateLabel(input.date) : '';
  // The course, when there is one, takes the place of the date in the subline.
  const sub = input.courseName
    ? `${input.label} · ${input.courseName}`
    : when
      ? `${input.label} · ${when}`
      : input.label;
  return {
    tone: input.date ? 'warm' : 'neutral',
    tileMain,
    tileSub,
    title: title || input.placeholder,
    placeholder: title === '',
    sub,
    pill: days === null ? undefined : countdownLabel(days),
    pillTone: 'warm',
  };
}

// --- Route params ------------------------------------------------------------

/**
 * A pre-fill date from the URL (Aurey's action cards), or null when it is not
 * a real `YYYY-MM-DD` day. Params arrive as anything: a bad one must not
 * reach the form as if it were a chosen date.
 */
export function validIsoDate(value: unknown): ISODate | null {
  if (typeof value !== 'string') return null;
  return fromISODate(value as ISODate) ? (value as ISODate) : null;
}

/** `value` when it names one of `ids`, otherwise null (a stale or invented id from the URL). */
export function knownId(value: unknown, ids: string[]): string | null {
  return typeof value === 'string' && ids.includes(value) ? value : null;
}

/** A free-text param, or '' when it is missing or not a single string. */
export function textParam(value: unknown): string {
  return typeof value === 'string' ? value : '';
}
