import { buildDayItems } from '@/features/agenda/group-sessions';
import type { CalendarEvent } from '@/services/calendar.service';

const make = (id: string, kind: CalendarEvent['kind'], minutes = 0, subtitle?: string): CalendarEvent => ({
  id,
  kind,
  date: '2026-10-03',
  title: id,
  subtitle,
  durationMinutes: minutes,
  refId: id,
  editable: true,
});

const day = [
  make('lez', 'lezione'),
  make('s1', 'sessione', 20, 'Statistica'),
  make('s2', 'sessione', 15, 'Statistica'),
  make('task', 'task'),
  make('s3', 'sessione', 10, 'Statistica'),
];

describe('buildDayItems', () => {
  it('folds three sessions into one group row at the first session', () => {
    const items = buildDayItems('2026-10-03', day, {});
    expect(items.map((item) => item.type)).toEqual(['event', 'group', 'event']);
    const group = items[1];
    expect(group.type === 'group' && group.totalMinutes).toBe(45);
    expect(group.type === 'group' && group.commonSubtitle).toBe('Statistica');
  });

  it('lists the members in their own slots once open', () => {
    const items = buildDayItems('2026-10-03', day, { 'g-2026-10-03': true });
    expect(items).toHaveLength(6);
    expect(items[2].type === 'event' && items[2].memberIndex).toBe(0);
    expect(items[3].type === 'event' && items[3].memberIndex).toBe(1);
  });

  it('leaves two sessions alone, and respects groupSessions=false', () => {
    expect(buildDayItems('2026-10-03', day.slice(0, 3), {}).every((item) => item.type === 'event')).toBe(
      true,
    );
    expect(buildDayItems('2026-10-03', day, {}, false)).toHaveLength(5);
  });
});
