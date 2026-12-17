
import { computeExamPace } from '@/features/exams/exam-pace';
import {
  buildTodayPlan,
  computeStreakBars,
  computeStudyStreak,
  countUnorganizedMaterials,
  selectUpcomingExams,
  summarizeToday,
} from '@/features/home/home-summary';
import type { StudyPlanResult } from '@/services/study-plan.service';
import type { Exam, Material, StudySession, Topic } from '@/types';
import { fromISODate } from '@/utils/date';

const TODAY = '2026-10-08';

let seq = 0;
function session(overrides: Partial<StudySession>): StudySession {
  return {
    id: `s${seq++}`,
    topicId: 't1',
    examId: 'e1',
    title: 'Ripassa',
    date: TODAY,
    durationMinutes: 30,
    status: 'planned',
    ...overrides,
  };
}

const done = (day: string, extra: Partial<StudySession> = {}) =>
  session({ status: 'done', date: day, completedAt: `${day}T10:00:00.000Z`, ...extra });

function exam(id: string, date: string, credits?: number): Exam {
  return { id, name: id, courseId: 'c1', date, topicIds: [], ...(credits ? { credits } : {}) };
}

function topic(id: string, examId: string, mastery: Topic['mastery'] = 0): Topic {
  return { id, examId, title: id, weight: 1, mastery, notes: '' };
}

describe('time zone', () => {
  it('runs in Europe/Rome', () => {
    expect(new Date('2026-10-07T22:30:00.000Z').getDate()).toBe(8);
  });
});

describe('computeStudyStreak', () => {
  it('counts consecutive days ending today', () => {
    expect(computeStudyStreak([done('2026-10-06'), done('2026-10-07'), done('2026-10-08')], TODAY)).toBe(3);
  });

  it('does not break when today has nothing done yet', () => {
    expect(computeStudyStreak([done('2026-10-06'), done('2026-10-07')], TODAY)).toBe(2);
  });

  it('stops at a one-day gap', () => {
    expect(computeStudyStreak([done('2026-10-05'), done('2026-10-06'), done('2026-10-08')], TODAY)).toBe(1);
  });

  it('is 0 with no sessions', () => {
    expect(computeStudyStreak([], TODAY)).toBe(0);
  });

  it('ignores planned and skipped sessions', () => {
    expect(computeStudyStreak([session({ status: 'planned' }), session({ status: 'skipped' })], TODAY)).toBe(
      0,
    );
  });

  it('counts a session completed at 00:30 local time for that day, not the one before', () => {
    // 22:30 UTC on the 7th is 00:30 on the 8th in Rome (CEST, UTC+2).
    const lateNight = session({
      status: 'done',
      date: '2026-10-07',
      completedAt: '2026-10-07T22:30:00.000Z',
    });
    // Counts for the 8th only: seen from the 7th there is no streak.
    expect(computeStudyStreak([lateNight], TODAY)).toBe(1);
    expect(computeStudyStreak([lateNight], '2026-10-07')).toBe(0);
  });

  it('falls back to the planned day for sessions without completedAt', () => {
    expect(computeStudyStreak([session({ status: 'done', date: '2026-10-07' })], TODAY)).toBe(1);
  });
});

describe('computeStreakBars', () => {
  const bars = computeStreakBars(
    [
      done('2026-10-03', { durationMinutes: 40 }),
      done('2026-10-08', { durationMinutes: 30, actualMinutes: 25 }),
      done('2026-10-08', { durationMinutes: 20 }),
      session({ status: 'planned', date: '2026-10-09', durationMinutes: 45 }),
      session({ status: 'skipped', date: '2026-10-09', durationMinutes: 60 }),
      session({ status: 'planned', date: '2026-10-08', durationMinutes: 99 }),
    ],
    TODAY,
  );

  it('returns 5 past days, today and tomorrow', () => {
    expect(bars.map((bar) => bar.date)).toEqual([
      '2026-10-03',
      '2026-10-04',
      '2026-10-05',
      '2026-10-06',
      '2026-10-07',
      '2026-10-08',
      '2026-10-09',
    ]);
    expect(bars.map((bar) => bar.isToday)).toEqual([false, false, false, false, false, true, false]);
    expect(bars.map((bar) => bar.isFuture)).toEqual([false, false, false, false, false, false, true]);
  });

  it('sums done minutes (actual when present) up to today and planned minutes tomorrow', () => {
    expect(bars.map((bar) => bar.minutes)).toEqual([40, 0, 0, 0, 0, 45, 45]);
  });
});

describe('summarizeToday + buildTodayPlan', () => {
  const focus = exam('e1', '2026-10-20');
  const topics = [topic('t1', 'e1'), topic('t2', 'e1'), topic('t3', 'e1')];

  it('does not count twice a topic that already has a saved session', () => {
    const sessions = [session({ topicId: 't1', durationMinutes: 30 })];
    const plan: StudyPlanResult = {
      tasks: [
        { id: 'p1', topicId: 't1', title: 'Studia t1', durationMinutes: 25 },
        { id: 'p3', topicId: 't3', title: 'Studia t3', durationMinutes: 15 },
      ],
      totalMinutes: 40,
    };
    expect(summarizeToday(sessions, plan, TODAY)).toEqual({ minutes: 45, plannedCount: 2 });
  });

  it('excludes skipped sessions and other days', () => {
    const sessions = [
      session({ topicId: 't1', status: 'skipped', durationMinutes: 50 }),
      session({ topicId: 't2', date: '2026-10-07', durationMinutes: 50 }),
    ];
    const plan: StudyPlanResult = {
      tasks: [{ id: 'p1', topicId: 't1', title: 'Studia t1', durationMinutes: 20 }],
      totalMinutes: 20,
    };
    expect(summarizeToday(sessions, plan, TODAY)).toEqual({ minutes: 20, plannedCount: 1 });
  });

  it('works with no plan', () => {
    expect(summarizeToday([], null, TODAY)).toEqual({ minutes: 0, plannedCount: 0 });
  });

  it('returns null without a focus exam', () => {
    expect(buildTodayPlan(null, topics, [], 60, TODAY)).toBeNull();
  });

  it('fills only the budget left by saved sessions, over the other topics', () => {
    const sessions = [session({ topicId: 't1', durationMinutes: 30 })];
    const plan = buildTodayPlan(focus, topics, sessions, 60, TODAY)!;
    expect(plan.tasks.map((task) => task.topicId)).not.toContain('t1');
    expect(plan.totalMinutes).toBeLessThanOrEqual(30);
    expect(summarizeToday(sessions, plan, TODAY).minutes).toBeLessThanOrEqual(60);
  });

  it('respects dailyMinutes when nothing is saved', () => {
    const plan = buildTodayPlan(focus, topics, [], 60, TODAY)!;
    expect(plan.totalMinutes).toBeGreaterThan(0);
    expect(plan.totalMinutes).toBeLessThanOrEqual(60);
  });

  it('does not spend budget on skipped sessions', () => {
    const skipped = [session({ topicId: 't1', status: 'skipped', durationMinutes: 60 })];
    const plan = buildTodayPlan(focus, topics, skipped, 60, TODAY)!;
    expect(plan.totalMinutes).toBeGreaterThan(0);
    expect(plan.tasks.map((task) => task.topicId)).toContain('t1');
  });

  it('plans nothing when saved sessions already fill the budget', () => {
    const sessions = [session({ topicId: 't1', durationMinutes: 60 })];
    expect(buildTodayPlan(focus, topics, sessions, 60, TODAY)).toEqual({ tasks: [], totalMinutes: 0 });
  });
});

describe('selectUpcomingExams', () => {
  const exams = [
    exam('past', '2026-10-01', 9),
    exam('broken', 'not-a-date'),
    exam('far', '2026-12-30'),
    exam('mid', '2026-10-20', 6),
    exam('soon', '2026-10-10'),
    exam('nov', '2026-11-30'),
    exam('today', TODAY),
  ];
  const topics = [topic('a', 'soon'), topic('b', 'mid', 4)];
  const rows = selectUpcomingExams(exams, topics, TODAY, 3);

  it('orders nearest first, excluding past and undated, up to the limit', () => {
    expect(rows.map((row) => row.exam.id)).toEqual(['today', 'soon', 'mid']);
    expect(rows.map((row) => row.daysLeft)).toEqual([0, 2, 12]);
  });

  it('shows CFU only when the exam has them', () => {
    expect(rows.map((row) => row.credits)).toEqual([undefined, undefined, 6]);
  });

  it('marks behind exactly as exam-pace does', () => {
    const now = fromISODate(TODAY)!;
    for (const row of rows) expect(row.behind).toBe(computeExamPace(row.exam, topics, now).behind);
    expect(rows.find((row) => row.exam.id === 'soon')!.behind).toBe(true);
    expect(rows.find((row) => row.exam.id === 'mid')!.behind).toBe(false);
  });
});

describe('countUnorganizedMaterials', () => {
  const material = (id: string, organizedAt?: string): Material => ({
    id,
    title: id,
    kind: 'text',
    sourceText: '',
    createdAt: '2026-10-01T10:00:00.000Z',
    ...(organizedAt ? { organizedAt } : {}),
  });

  it('counts materials without organizedAt', () => {
    expect(countUnorganizedMaterials([])).toBe(0);
    expect(
      countUnorganizedMaterials([material('a'), material('b', '2026-10-02T10:00:00.000Z'), material('c')]),
    ).toBe(2);
  });
});
