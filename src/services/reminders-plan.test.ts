import { buildReminderPlan, MAX_SCHEDULED } from '@/services/reminders-plan';
import type { Deadline, Exam, StudySession } from '@/types';

const now = new Date(2026, 9, 19, 8, 0); // 19 Oct 2026, 08:00 local

const session = (id: string, date: string, over: Partial<StudySession> = {}): StudySession => ({
  id,
  topicId: 't',
  examId: 'e',
  title: `Sessione ${id}`,
  date,
  durationMinutes: 45,
  status: 'planned',
  ...over,
});
const exam = (id: string, date: string): Exam => ({
  id,
  name: `Esame ${id}`,
  courseId: 'c',
  date,
  topicIds: [],
});
const deadline = (id: string, date: string): Deadline => ({ id, title: `Consegna ${id}`, date });
const plan = (over: { sessions?: StudySession[]; exams?: Exam[]; deadlines?: Deadline[]; now?: Date }) =>
  buildReminderPlan({ sessions: [], exams: [], deadlines: [], now, ...over });
const iso = (d: Date) =>
  `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;

describe('buildReminderPlan', () => {
  it('returns nothing for empty input', () => {
    expect(plan({})).toEqual([]);
  });

  it('fires exam reminders at 7, 3 and 1 days before, 09:00 local', () => {
    const result = plan({ exams: [exam('1', '2026-11-10')] });
    expect(result.map((r) => r.id)).toEqual(['exam:1:7d', 'exam:1:3d', 'exam:1:1d']);
    expect(result.map((r) => r.fireAt.getDate())).toEqual([3, 7, 9]);
    expect(result.every((r) => r.fireAt.getHours() === 9 && r.fireAt.getMinutes() === 0)).toBe(true);
    expect(result[2].body).toBe("L'esame è domani");
    expect(result[0].body).toBe("Mancano 7 giorni all'esame");
  });

  it('drops reminders in the past; one exactly at now is dropped, one later today is kept', () => {
    // Exam on 22 Oct: 7d (15 Oct) is past; 3d is 19 Oct 09:00, still ahead of 08:00.
    expect(plan({ exams: [exam('1', '2026-10-22')] }).map((r) => r.id)).toEqual(['exam:1:3d', 'exam:1:1d']);
    const atNine = plan({ exams: [exam('1', '2026-10-22')], now: new Date(2026, 9, 19, 9, 0) });
    expect(atNine.map((r) => r.id)).toEqual(['exam:1:1d']);
    expect(plan({ exams: [exam('1', '2026-10-01')] })).toEqual([]);
  });

  it('deadlines: day before and on the day', () => {
    const result = plan({ deadlines: [deadline('1', '2026-10-25')] });
    expect(result.map((r) => r.body)).toEqual(['Scade domani', 'Scade oggi']);
  });

  it('one reminder per day with planned sessions; done and skipped are ignored', () => {
    const result = plan({
      sessions: [
        session('1', '2026-10-20'),
        session('2', '2026-10-20', { durationMinutes: 75 }),
        session('3', '2026-10-20', { status: 'done' }),
        session('4', '2026-10-21', { status: 'skipped' }),
        session('5', '2026-10-22'),
      ],
    });
    expect(result.map((r) => r.id)).toEqual(['sessions:2026-10-20', 'sessions:2026-10-22']);
    expect(result[0].body).toBe('2 sessioni in programma, 2h in tutto');
    expect(result[1].body).toBe('Sessione 5 · 45 min');
  });

  it('skips past session days', () => {
    expect(plan({ sessions: [session('1', '2026-10-18')] })).toEqual([]);
  });

  it('caps at MAX_SCHEDULED keeping the nearest, sorted', () => {
    const sessions = Array.from({ length: 100 }, (_, i) =>
      session(`${i}`, iso(new Date(2026, 10, 1 + i))),
    ).reverse();
    const result = plan({ sessions });
    expect(result).toHaveLength(MAX_SCHEDULED);
    const times = result.map((r) => r.fireAt.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(result[0].id).toBe('sessions:2026-11-01');
  });

  it('keeps 09:00 local across DST changes (Europe/Rome)', () => {
    expect(plan({ sessions: [session('1', '2026-10-25')] })[0].fireAt.getHours()).toBe(9);
    const spring = plan({ sessions: [session('1', '2027-03-28')], now: new Date(2027, 2, 20) });
    expect(spring[0].fireAt.getHours()).toBe(9);
    // Exam on 1 Nov: the 7d reminder (25 Oct) falls on the day clocks go back.
    const across = plan({ exams: [exam('1', '2026-11-01')] });
    expect(across.map((r) => `${r.fireAt.getDate()}@${r.fireAt.getHours()}`)).toEqual([
      '25@9',
      '29@9',
      '31@9',
    ]);
  });

  it('ignores malformed dates', () => {
    expect(plan({ exams: [exam('1', 'boom')] })).toEqual([]);
  });
});
