import {
  formatHours,
  isUntouchedStarter,
  summarizeWorkload,
  weightsFromHours,
  workloadMessage,
} from '@/features/program/workload';

describe('program workload', () => {
  it('weights topics by hours and sums to 1', () => {
    const w = weightsFromHours([2, 6, 2]);
    expect(w).toEqual([0.2, 0.6, 0.2]);
    expect(weightsFromHours([0, 0])).toEqual([0.5, 0.5]);
    expect(weightsFromHours([])).toEqual([]);
  });

  it('recognises only untouched starter topics', () => {
    expect(isUntouchedStarter({ title: 'Fondamenti', mastery: 0, notes: '' })).toBe(true);
    expect(isUntouchedStarter({ title: 'Fondamenti', mastery: 2, notes: '' })).toBe(false);
    expect(isUntouchedStarter({ title: 'Fondamenti', mastery: 0, notes: 'ho scritto' })).toBe(false);
    expect(isUntouchedStarter({ title: 'Derivate', mastery: 0, notes: '' })).toBe(false);
  });

  it('compares programme hours with the time left', () => {
    // 28 days × 4/7 study days × 120 min = 32 h available.
    const base = { daysLeft: 28, dailyMinutes: 120, studyDaysPerWeek: 4 };
    expect(summarizeWorkload({ ...base, totalHours: 20 })).toMatchObject({ availableHours: 32, balance: 'ok' });
    expect(summarizeWorkload({ ...base, totalHours: 28 }).balance).toBe('tight');
    const short = summarizeWorkload({ ...base, totalHours: 48 });
    expect(short.balance).toBe('short');
    // 48 h over 16 study days = 180 min per day.
    expect(short.minutesPerDayNeeded).toBe(180);
  });

  it('does not judge without a date or a budget', () => {
    expect(summarizeWorkload({ totalHours: 10, daysLeft: null, dailyMinutes: 60, studyDaysPerWeek: 5 }).balance).toBe('unknown');
    expect(summarizeWorkload({ totalHours: 10, daysLeft: -3, dailyMinutes: 60, studyDaysPerWeek: 5 }).balance).toBe('unknown');
    expect(summarizeWorkload({ totalHours: 10, daysLeft: 10, dailyMinutes: 0, studyDaysPerWeek: 5 }).balance).toBe('unknown');
  });

  it('words the result in Italian', () => {
    expect(formatHours(12)).toBe('12 h');
    expect(formatHours(12.5)).toBe('12,5 h');
    const short = summarizeWorkload({ totalHours: 48, daysLeft: 28, dailyMinutes: 120, studyDaysPerWeek: 4 });
    expect(workloadMessage(short, 28)).toMatch(/Non basta il tempo.*48 h.*32 h.*180 minuti/);
    const none = summarizeWorkload({ totalHours: 10, daysLeft: null, dailyMinutes: 60, studyDaysPerWeek: 5 });
    expect(workloadMessage(none, null)).toBe('Servono circa 10 h di studio in tutto.');
  });
});
