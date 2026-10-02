import type { ISODate, Weekday } from '@/types';

/** Local-time date helpers. Everything is stored as `YYYY-MM-DD`. */

export function toISODate(date: Date): ISODate {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

/** Parses `YYYY-MM-DD` at local midnight. Returns null when malformed. */
export function fromISODate(value: ISODate): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));

  // Rejects impossible dates that Date would silently roll over (e.g. 31/02).
  if (date.getMonth() !== Number(month) - 1 || date.getDate() !== Number(day)) return null;
  return date;
}

/** Converts a `GG/MM/AAAA` string typed by the user into an ISO date. */
export function fromDisplayDate(value: string): ISODate | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;

  const [, day, month, year] = match;
  return fromISODate(`${year}-${month}-${day}`) ? `${year}-${month}-${day}` : null;
}

export function toDisplayDate(value: ISODate): string {
  const date = fromISODate(value);
  if (!date) return value;
  return `${`${date.getDate()}`.padStart(2, '0')}/${`${date.getMonth() + 1}`.padStart(2, '0')}/${date.getFullYear()}`;
}

/** Whole days from today to `value`. Negative when already past. */
export function daysUntil(value: ISODate, today = new Date()): number {
  const target = fromISODate(value);
  if (!target) return 0;

  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((target.getTime() - start.getTime()) / msPerDay);
}

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  0: 'Dom',
  1: 'Lun',
  2: 'Mar',
  3: 'Mer',
  4: 'Gio',
  5: 'Ven',
  6: 'Sab',
};

/** Full weekday names — the short `WEEKDAY_LABELS` are for grids, these for prose. */
const WEEKDAY_FULL: Record<Weekday, string> = {
  0: 'domenica',
  1: 'lunedì',
  2: 'martedì',
  3: 'mercoledì',
  4: 'giovedì',
  5: 'venerdì',
  6: 'sabato',
};

/** "2h 15m", "45 min", "1h". */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

/** "Esame oggi", "Esame domani", "Esame tra 12 giorni". */
export function formatExamCountdown(daysLeft: number): string {
  if (daysLeft <= 0) return 'Esame oggi';
  if (daysLeft === 1) return 'Esame domani';
  return `Esame tra ${daysLeft} giorni`;
}

/** "Oggi", "Domani", "Tra 5 giorni" — for compact rows. */
export function formatDaysLeft(daysLeft: number): string {
  if (daysLeft <= 0) return 'Oggi';
  if (daysLeft === 1) return 'Domani';
  return `Tra ${daysLeft} giorni`;
}

/** "Oggi", "Domani", "12 giorni" — bare, for a countdown badge next to a date. */
export function formatDaysLeftShort(daysLeft: number): string {
  if (daysLeft <= 0) return 'Oggi';
  if (daysLeft === 1) return 'Domani';
  return `${daysLeft} giorni`;
}

const MONTH_NAMES = [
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

/** "29 settembre". */
export function formatExamDate(value: ISODate): string {
  const date = fromISODate(value);
  if (!date) return value;
  return `${date.getDate()} ${MONTH_NAMES[date.getMonth()]}`;
}

/** "14 marzo 2027" — a date far enough away that the year has to be said. */
export function formatDayMonthYear(date: Date): string {
  return `${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

/** "Giovedì 24 settembre" — the date line under Home's greeting. */
export function formatFullDate(date = new Date()): string {
  const weekday = WEEKDAY_FULL[date.getDay() as Weekday];
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${date.getDate()} ${MONTH_NAMES[date.getMonth()]}`;
}

/** "Settembre 2026" — a month grid's header. */
export function formatMonthYear(date: Date): string {
  const name = MONTH_NAMES[date.getMonth()];
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${date.getFullYear()}`;
}

/** Every ISO date from `start` to `end`, inclusive. Empty if either is malformed. */
export function eachDateInRange(start: ISODate, end: ISODate): ISODate[] {
  const startDate = fromISODate(start);
  const endDate = fromISODate(end);
  if (!startDate || !endDate) return [];

  const dates: ISODate[] = [];
  for (let cursor = startDate; cursor <= endDate; cursor = addDays(cursor, 1)) {
    dates.push(toISODate(cursor));
  }
  return dates;
}

export function weekdayOf(value: ISODate): Weekday {
  const date = fromISODate(value);
  return (date ? date.getDay() : 0) as Weekday;
}

/** Monday-first weekday order — how the app already lists a week everywhere else. */
export const WEEK_MONDAY_FIRST: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

/** The Monday on/before `value`. */
export function startOfWeek(value: ISODate): ISODate {
  const date = fromISODate(value) ?? new Date();
  const mondayOffset = (date.getDay() + 6) % 7;
  return toISODate(addDays(date, -mondayOffset));
}

/** True when `date` is within [`start`, `end`] — safe on plain ISO strings. */
export function isWithinRange(date: ISODate, start: ISODate, end: ISODate): boolean {
  return date >= start && date <= end;
}

/** "HH:MM", 24h, loosely validated. */
export function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim());
}
