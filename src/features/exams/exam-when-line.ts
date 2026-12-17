import type { ISODate, Weekday } from '@/types';
import { WEEKDAY_LABELS, formatDaysLeft, formatExamDate, fromISODate } from '@/utils/date';

/**
 * The grey line of an Esami row. Upcoming: "Gio · tra 26 giorni" (the date box
 * already says day and month); past: "Mer 16 settembre · passato".
 */
export function examWhenLine(date: ISODate, daysLeft: number): string {
  const parsed = fromISODate(date);
  const weekday = parsed ? WEEKDAY_LABELS[parsed.getDay() as Weekday] : '';
  if (daysLeft < 0) return `${weekday} ${formatExamDate(date)} · passato`;
  return `${weekday} · ${formatDaysLeft(daysLeft).toLowerCase()}`;
}
