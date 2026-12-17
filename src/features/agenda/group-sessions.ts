import type { CalendarEvent } from '@/services/calendar.service';
import type { ISODate } from '@/types';

/** Three or more study sessions in one day fold into a single row (Agenda board). */
export const GROUP_MIN_SESSIONS = 3;

export type AgendaItem =
  | { type: 'event'; event: CalendarEvent; memberIndex: number | null }
  | {
      type: 'group';
      key: string;
      sessions: CalendarEvent[];
      totalMinutes: number;
      /** Set only when every session carries the same subtitle, so the row can name it. */
      commonSubtitle?: string;
      open: boolean;
    };

/**
 * One day's events as the rows the Agenda draws. The group row stands where the
 * first session was; its members follow in their own time slots only while it
 * is open, so a closed day is one line instead of a stack of near-identical ones.
 * `memberIndex` is the session's position in the group, which staggers its entrance.
 */
export function buildDayItems(
  date: ISODate,
  events: CalendarEvent[],
  openGroups: Record<string, boolean>,
  groupSessions = true,
): AgendaItem[] {
  const sessions = events.filter((event) => event.kind === 'sessione');
  const grouped = groupSessions && sessions.length >= GROUP_MIN_SESSIONS;
  const key = `g-${date}`;
  const open = !!openGroups[key];
  const items: AgendaItem[] = [];
  let groupPlaced = false;

  for (const event of events) {
    if (!grouped || event.kind !== 'sessione') {
      items.push({ type: 'event', event, memberIndex: null });
      continue;
    }
    if (!groupPlaced) {
      groupPlaced = true;
      const subtitles = new Set(sessions.map((session) => session.subtitle ?? ''));
      const [only] = [...subtitles];
      items.push({
        type: 'group',
        key,
        sessions,
        totalMinutes: sessions.reduce((sum, session) => sum + (session.durationMinutes ?? 0), 0),
        commonSubtitle: subtitles.size === 1 && only ? only : undefined,
        open,
      });
    }
    if (open) items.push({ type: 'event', event, memberIndex: sessions.indexOf(event) });
  }

  return items;
}
