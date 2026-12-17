import type { CalendarEvent } from '@/services/calendar.service';
import type { ISODate, StudyPriority } from '@/types';
import { addDays, formatDuration, fromISODate, startOfWeek, toISODate } from '@/utils/date';

/** Pure logic of the Profilo screen: kept free of React and storage so it can be tested. */

/** Daily rhythm bounds and step of the "Modifica obiettivi" stepper (board: 30 min .. 6 h, by 15). */
export const DAILY_MINUTES_MIN = 30;
export const DAILY_MINUTES_MAX = 360;
export const DAILY_MINUTES_STEP = 15;

/** What the stepper shows when the stored value is missing or not a number. */
const DAILY_MINUTES_FALLBACK = 90;

const MONTHS_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

/** Monday-first, as the app lists a week everywhere else. */
export const WEEKDAY_SHORT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'] as const;
/** One letter under each bar. */
export const WEEKDAY_LETTER = ['L', 'M', 'M', 'G', 'V', 'S', 'D'] as const;

/** "20 dic" — the short date of the "pronto entro" tile; "Nessuna data" when there is none. */
export function formatShortDate(value: ISODate | null | undefined): string {
  const date = value ? fromISODate(value) : null;
  if (!date) return 'Nessuna data';
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`;
}

/** True for a whole number of minutes inside the stepper's range. */
export function isValidDailyMinutes(minutes: number): boolean {
  return Number.isInteger(minutes) && minutes >= DAILY_MINUTES_MIN && minutes <= DAILY_MINUTES_MAX;
}

/** Brings any stored value into the stepper's range (rounded to whole minutes). */
export function clampDailyMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return DAILY_MINUTES_FALLBACK;
  return Math.min(DAILY_MINUTES_MAX, Math.max(DAILY_MINUTES_MIN, Math.round(minutes)));
}

/**
 * One tap of the stepper. A value that is not on the 15-minute grid (the
 * onboarding stored whatever it offered) snaps to the next grid point in the
 * direction of the tap instead of drifting off it forever.
 */
export function stepDailyMinutes(current: number, direction: 1 | -1): number {
  const value = clampDailyMinutes(current);
  const next =
    direction > 0
      ? (Math.floor(value / DAILY_MINUTES_STEP) + 1) * DAILY_MINUTES_STEP
      : (Math.ceil(value / DAILY_MINUTES_STEP) - 1) * DAILY_MINUTES_STEP;
  return clampDailyMinutes(next);
}

export type WeekPlan = {
  /** Planned minutes per day, Monday first (always 7 entries). */
  minutes: number[];
  /** Number of planned study sessions in the week. */
  sessions: number;
  /** The 7 ISO dates of the week, Monday first. */
  dates: ISODate[];
};

/** The 7 days of the week that contains `today`, Monday first. */
export function weekDates(today: ISODate): ISODate[] {
  const monday = fromISODate(startOfWeek(today)) ?? new Date();
  return Array.from({ length: 7 }, (_, index) => toISODate(addDays(monday, index)));
}

/** Index (0 = Monday) of `today` inside its week. */
export function todayIndex(today: ISODate): number {
  const date = fromISODate(today) ?? new Date();
  return (date.getDay() + 6) % 7;
}

/** Sums the study sessions of `events` into the 7 days of the week. Other event kinds are ignored. */
export function planFromEvents(
  events: Pick<CalendarEvent, 'kind' | 'date' | 'durationMinutes'>[],
  today: ISODate,
): WeekPlan {
  const dates = weekDates(today);
  const minutes = dates.map(() => 0);
  let sessions = 0;

  for (const event of events) {
    if (event.kind !== 'sessione') continue;
    const index = dates.indexOf(event.date);
    if (index === -1) continue;
    minutes[index] += event.durationMinutes ?? 0;
    sessions += 1;
  }

  return { minutes, sessions, dates };
}

/**
 * Bar height in px. The board scales one hour to 56 px; when a day goes past
 * an hour the whole chart scales to its longest day instead of overflowing
 * the 84 px column. A day with nothing planned keeps a 4 px stub so it can
 * still be seen and tapped.
 */
export function barHeight(minutes: number, maxMinutes: number, fullHeight = 56, stub = 4): number {
  const scale = Math.max(maxMinutes, 60);
  if (minutes <= 0) return stub;
  return Math.max(stub, Math.round((minutes / scale) * fullHeight));
}

/** "Sab · 1h" — the readout above the bars for the selected day. */
export function dayReadout(index: number, minutes: number): string {
  return `${WEEKDAY_SHORT[index]} · ${formatDuration(minutes)}`;
}

/** Spoken label of one bar. */
export function dayAriaLabel(index: number, minutes: number, isToday: boolean): string {
  return `${WEEKDAY_SHORT[index]}, ${formatDuration(minutes)} pianificati${isToday ? ', oggi' : ''}`;
}

/** "7 sessioni" / "1 sessione". */
export function sessionsLabel(count: number): string {
  return `${count} ${count === 1 ? 'sessione' : 'sessioni'}`;
}

/** Same labels as `onboarding/studio.tsx`'s priority picker, shown back here as the student's stated goal. */
export const PRIORITY_LABELS: Record<StudyPriority, string> = {
  'superare-tutti': 'Superare tutti gli esami',
  'voti-alti': 'Puntare a voti alti',
  recupero: 'Recuperare arretrati',
  equilibrio: 'Equilibrio',
};

/** The order of the four radio rows in "Modifica obiettivi". */
export const PRIORITY_ORDER: StudyPriority[] = ['superare-tutti', 'voti-alti', 'recupero', 'equilibrio'];

/** The name shown when the student has not set one. */
export function displayName(name: string): string {
  return name.trim() || 'Studente';
}

/** Initials for the header monogram: first letter of up to the first two words. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('');
}

/** "{corso} · {università}" under the name, with the board's fallback copy. */
export function profileLine(degree: string, university: string): string {
  const course = degree.trim() || 'Corso di studi non impostato';
  const uni = university.trim();
  return uni ? `${course} · ${uni}` : course;
}
