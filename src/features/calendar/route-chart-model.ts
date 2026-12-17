import type { ISODate } from '@/types';
import { WEEKDAY_LABELS, formatDuration, formatExamDate, weekdayOf } from '@/utils/date';

export type RouteDay = {
  date: ISODate;
  /** Minutes of study planned that day. */
  studyMinutes: number;
  /** The name of the exam falling on this day, if one does. */
  examName: string | null;
};

/** Tall enough to tell 30 minutes from three hours, short enough to leave the page to the agenda. */
export const CHART_HEIGHT = 76;
/** A day with nothing planned still gets a mark — otherwise it reads as missing data. */
export const EMPTY_BAR_HEIGHT = 4;
/** Shortest bar that still carries a plan: the board's 16 + up to 60 for a full day. */
const MIN_PLANNED_HEIGHT = 16;

/**
 * The scale is the busiest day of the run, or the daily budget when every day
 * sits under it. Scaling to the budget alone flattens the chart the moment one
 * day goes over; scaling to the busiest alone would make a week of
 * twenty-minute sessions look like a week of hard work.
 */
export function routeScale(days: RouteDay[], dailyMinutes: number): number {
  const busiest = days.reduce((most, day) => Math.max(most, day.studyMinutes), 0);
  return Math.max(busiest, dailyMinutes > 0 ? dailyMinutes : 120);
}

/** An exam is a full-height bar; a planned day 16..76; a free day a 4 pt stub. */
export function barHeight(day: RouteDay, scale: number): number {
  if (day.examName !== null) return CHART_HEIGHT;
  if (day.studyMinutes <= 0) return EMPTY_BAR_HEIGHT;
  const ratio = Math.min(day.studyMinutes / scale, 1);
  return Math.round(MIN_PLANNED_HEIGHT + ratio * (CHART_HEIGHT - MIN_PLANNED_HEIGHT));
}

/** "14" for 2026-10-14. */
export function dayOfMonth(date: ISODate): number {
  return Number(date.slice(8, 10));
}

export function isMonthStart(date: ISODate): boolean {
  return dayOfMonth(date) === 1;
}

/**
 * The number under a bar appears only where it helps reading: Mondays, today,
 * the selected day, and the first of a month (as "NOV", not "1").
 */
export function numberLabel(date: ISODate, hot: boolean): string {
  if (isMonthStart(date)) return (formatExamDate(date).split(' ')[1] ?? '').slice(0, 3).toUpperCase();
  if (weekdayOf(date) === 1 || hot) return String(dayOfMonth(date));
  return '';
}

/** The weekday initial under a bar: D L M M G V S. */
export function weekdayInitial(date: ISODate): string {
  return WEEKDAY_LABELS[weekdayOf(date)].charAt(0);
}

export type RouteSummary = {
  nextExam: RouteDay | null;
  /** Days from today to `nextExam`; the run starts today and has no gaps. */
  daysToExam: number | null;
  minutesBeforeExam: number;
  freeDays: number;
};

export function summarizeRoute(days: RouteDay[]): RouteSummary {
  const examIndex = days.findIndex((day) => day.examName !== null);
  const nextExam = examIndex >= 0 ? days[examIndex] : null;
  const considered = nextExam ? days.slice(0, examIndex) : days;
  return {
    nextExam,
    daysToExam: nextExam ? examIndex : null,
    minutesBeforeExam: considered.reduce((sum, day) => sum + day.studyMinutes, 0),
    freeDays: considered.filter((day) => day.studyMinutes === 0 && day.examName === null).length,
  };
}

/** "Prossimo esame: Statistica · tra 12 giorni". Null when no exam is ahead. */
export function nextExamLine(summary: RouteSummary): string | null {
  if (!summary.nextExam || summary.daysToExam === null) return null;
  const when =
    summary.daysToExam === 0
      ? 'oggi'
      : summary.daysToExam === 1
        ? 'domani'
        : `tra ${summary.daysToExam} giorni`;
  return `Prossimo esame: ${summary.nextExam.examName} · ${when}`;
}

/** The line under the chart: study planned before the next exam, then the free days. */
export function summaryLine(summary: RouteSummary): string {
  const planned = formatDuration(summary.minutesBeforeExam);
  const head = summary.nextExam
    ? `${planned} pianificate prima di ${summary.nextExam.examName}.`
    : `${planned} pianificate nelle prossime settimane.`;
  if (summary.freeDays === 0) return head;
  return `${head} ${summary.freeDays} ${summary.freeDays === 1 ? 'giorno libero' : 'giorni liberi'}.`;
}

/** "Oggi · 3 ottobre", "Domani · 4 ottobre", "Sab 5 ottobre". */
export function dayHeading(date: ISODate, today: ISODate, tomorrow: ISODate): string {
  if (date === today) return `Oggi · ${formatExamDate(date)}`;
  if (date === tomorrow) return `Domani · ${formatExamDate(date)}`;
  return `${WEEKDAY_LABELS[weekdayOf(date)]} ${formatExamDate(date)}`;
}

/** "Da oggi al 14 novembre", from the last day the route runs to. */
export function routeEyebrow(days: RouteDay[]): string | undefined {
  const last = days[days.length - 1];
  return last ? `Da oggi al ${formatExamDate(last.date)}` : undefined;
}
