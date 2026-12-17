import {
  barHeight,
  dayHeading,
  nextExamLine,
  numberLabel,
  routeEyebrow,
  routeScale,
  summarizeRoute,
  summaryLine,
  weekdayInitial,
  type RouteDay,
} from '@/features/calendar/route-chart-model';

const day = (date: string, studyMinutes = 0, examName: string | null = null): RouteDay => ({
  date,
  studyMinutes,
  examName,
});

describe('route chart model', () => {
  it('sizes bars like the board: exam 76, free day 4, planned 16..76', () => {
    expect(barHeight(day('2026-10-03', 0, 'Statistica'), 120)).toBe(76);
    expect(barHeight(day('2026-10-03', 0), 120)).toBe(4);
    expect(barHeight(day('2026-10-03', 60), 120)).toBe(46);
    expect(barHeight(day('2026-10-03', 240), 120)).toBe(76);
  });

  it('scales to the busiest day, never below the daily budget', () => {
    expect(routeScale([day('2026-10-03', 30)], 60)).toBe(60);
    expect(routeScale([day('2026-10-03', 150)], 60)).toBe(150);
    expect(routeScale([], 0)).toBe(120);
  });

  it('shows a number only on Mondays, hot days and month starts', () => {
    // 2026-10-05 is a Monday, 2026-10-06 a Tuesday.
    expect(numberLabel('2026-10-05', false)).toBe('5');
    expect(numberLabel('2026-10-06', false)).toBe('');
    expect(numberLabel('2026-10-06', true)).toBe('6');
    expect(numberLabel('2026-11-01', false)).toBe('NOV');
  });

  it('writes the weekday initial', () => {
    expect(weekdayInitial('2026-10-05')).toBe('L');
    expect(weekdayInitial('2026-10-04')).toBe('D');
  });

  it('summarises the run up to the next exam', () => {
    const days = [
      day('2026-10-03', 45),
      day('2026-10-04'),
      day('2026-10-05', 90),
      day('2026-10-06', 0, 'Statistica'),
    ];
    const summary = summarizeRoute(days);
    expect(summary.daysToExam).toBe(3);
    expect(summary.minutesBeforeExam).toBe(135);
    expect(summary.freeDays).toBe(1);
    expect(nextExamLine(summary)).toBe('Prossimo esame: Statistica · tra 3 giorni');
    expect(summaryLine(summary)).toBe('2h 15m pianificate prima di Statistica. 1 giorno libero.');
  });

  it('handles a run with no exam', () => {
    const summary = summarizeRoute([day('2026-10-03', 30), day('2026-10-04', 0)]);
    expect(nextExamLine(summary)).toBeNull();
    expect(summaryLine(summary)).toBe('30 min pianificate nelle prossime settimane. 1 giorno libero.');
  });

  it('says oggi and domani for an imminent exam', () => {
    expect(nextExamLine(summarizeRoute([day('2026-10-03', 0, 'Fisica')]))).toBe(
      'Prossimo esame: Fisica · oggi',
    );
    expect(nextExamLine(summarizeRoute([day('2026-10-03'), day('2026-10-04', 0, 'Fisica')]))).toBe(
      'Prossimo esame: Fisica · domani',
    );
  });

  it('heads the day panel and the page', () => {
    expect(dayHeading('2026-10-03', '2026-10-03', '2026-10-04')).toBe('Oggi · 3 ottobre');
    expect(dayHeading('2026-10-04', '2026-10-03', '2026-10-04')).toBe('Domani · 4 ottobre');
    expect(dayHeading('2026-10-10', '2026-10-03', '2026-10-04')).toBe('Sab 10 ottobre');
    expect(routeEyebrow([day('2026-10-03'), day('2026-11-14')])).toBe('Da oggi al 14 novembre');
    expect(routeEyebrow([])).toBeUndefined();
  });
});
