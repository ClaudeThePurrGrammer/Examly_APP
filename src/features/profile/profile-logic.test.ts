import {
  barHeight,
  clampDailyMinutes,
  dayAriaLabel,
  dayReadout,
  displayName,
  formatShortDate,
  initialsOf,
  isValidDailyMinutes,
  planFromEvents,
  profileLine,
  sessionsLabel,
  stepDailyMinutes,
  todayIndex,
  weekDates,
} from '@/features/profile/profile-logic';

describe('formatShortDate', () => {
  it('writes day and abbreviated month without a leading zero', () => {
    expect(formatShortDate('2026-12-20')).toBe('20 dic');
    expect(formatShortDate('2026-01-05')).toBe('5 gen');
    expect(formatShortDate('2026-05-31')).toBe('31 mag');
  });

  it('falls back when there is no usable date', () => {
    expect(formatShortDate(null)).toBe('Nessuna data');
    expect(formatShortDate(undefined)).toBe('Nessuna data');
    expect(formatShortDate('')).toBe('Nessuna data');
    expect(formatShortDate('20/12/2026')).toBe('Nessuna data');
    expect(formatShortDate('2026-13-01')).toBe('Nessuna data');
    expect(formatShortDate('2026-02-31')).toBe('Nessuna data');
  });
});

describe('daily minutes', () => {
  it('validates the 30 min .. 6 h whole-minute range', () => {
    expect(isValidDailyMinutes(30)).toBe(true);
    expect(isValidDailyMinutes(360)).toBe(true);
    expect(isValidDailyMinutes(29)).toBe(false);
    expect(isValidDailyMinutes(375)).toBe(false);
    expect(isValidDailyMinutes(45.5)).toBe(false);
    expect(isValidDailyMinutes(Number.NaN)).toBe(false);
  });

  it('clamps stored values into range', () => {
    expect(clampDailyMinutes(10)).toBe(30);
    expect(clampDailyMinutes(1000)).toBe(360);
    expect(clampDailyMinutes(100.4)).toBe(100);
    expect(clampDailyMinutes(Number.NaN)).toBe(90);
  });

  it('steps by 15 and stops at the bounds', () => {
    expect(stepDailyMinutes(90, 1)).toBe(105);
    expect(stepDailyMinutes(90, -1)).toBe(75);
    expect(stepDailyMinutes(30, -1)).toBe(30);
    expect(stepDailyMinutes(360, 1)).toBe(360);
    expect(stepDailyMinutes(345, 1)).toBe(360);
  });

  it('snaps an off-grid value to the grid in the direction of the tap', () => {
    expect(stepDailyMinutes(100, 1)).toBe(105);
    expect(stepDailyMinutes(100, -1)).toBe(90);
    expect(stepDailyMinutes(5, 1)).toBe(45);
  });
});

describe('week plan', () => {
  // 2026-10-08 is a Thursday: the week is Mon 5 .. Sun 11 October.
  const TODAY = '2026-10-08';

  it('lists the seven days Monday first', () => {
    const dates = weekDates(TODAY);
    expect(dates[0]).toBe('2026-10-05');
    expect(dates[6]).toBe('2026-10-11');
    expect(dates).toHaveLength(7);
  });

  it('finds today inside the week', () => {
    expect(todayIndex(TODAY)).toBe(3);
    expect(todayIndex('2026-10-05')).toBe(0);
    expect(todayIndex('2026-10-11')).toBe(6);
  });

  it('sums only study sessions that fall inside the week', () => {
    const plan = planFromEvents(
      [
        { kind: 'sessione', date: '2026-10-05', durationMinutes: 45 },
        { kind: 'sessione', date: '2026-10-05', durationMinutes: 30 },
        { kind: 'sessione', date: '2026-10-11', durationMinutes: 60 },
        { kind: 'sessione', date: '2026-10-12', durationMinutes: 90 },
        { kind: 'esame', date: '2026-10-08', durationMinutes: 120 },
        { kind: 'sessione', date: '2026-10-09' },
      ],
      TODAY,
    );
    expect(plan.minutes).toEqual([75, 0, 0, 0, 0, 0, 60]);
    expect(plan.sessions).toBe(4);
  });

  it('returns a full empty week when nothing is planned', () => {
    const plan = planFromEvents([], TODAY);
    expect(plan.minutes).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(plan.sessions).toBe(0);
  });
});

describe('chart helpers', () => {
  it('scales one hour to 56 px like the board', () => {
    expect(barHeight(60, 60)).toBe(56);
    expect(barHeight(45, 60)).toBe(42);
    expect(barHeight(45, 45)).toBe(42);
  });

  it('scales to the longest day past an hour and keeps a stub for empty days', () => {
    expect(barHeight(120, 120)).toBe(56);
    expect(barHeight(60, 120)).toBe(28);
    expect(barHeight(0, 120)).toBe(4);
    expect(barHeight(1, 120)).toBe(4);
  });

  it('writes the readout and the spoken label', () => {
    expect(dayReadout(5, 60)).toBe('Sab · 1h');
    expect(dayReadout(0, 45)).toBe('Lun · 45 min');
    expect(dayAriaLabel(5, 75, true)).toBe('Sab, 1h 15m pianificati, oggi');
    expect(dayAriaLabel(1, 0, false)).toBe('Mar, 0 min pianificati');
  });

  it('pluralises sessions', () => {
    expect(sessionsLabel(1)).toBe('1 sessione');
    expect(sessionsLabel(0)).toBe('0 sessioni');
    expect(sessionsLabel(7)).toBe('7 sessioni');
  });
});

describe('header texts', () => {
  it('builds the monogram from the first two words', () => {
    expect(initialsOf('Claudio Andriani')).toBe('CA');
    expect(initialsOf('  mario  rossi bianchi ')).toBe('MR');
    expect(initialsOf('Claudio')).toBe('C');
    expect(initialsOf('   ')).toBe('?');
  });

  it('falls back to "Studente" for an empty name', () => {
    expect(displayName('')).toBe('Studente');
    expect(displayName('  ')).toBe('Studente');
    expect(displayName(' Claudio ')).toBe('Claudio');
  });

  it('writes the course and university line with the board fallback', () => {
    expect(profileLine('Informatica', 'Università di Bari')).toBe('Informatica · Università di Bari');
    expect(profileLine('', '')).toBe('Corso di studi non impostato');
    expect(profileLine('', 'Università di Bari')).toBe('Corso di studi non impostato · Università di Bari');
    expect(profileLine(' Informatica ', '  ')).toBe('Informatica');
  });
});
