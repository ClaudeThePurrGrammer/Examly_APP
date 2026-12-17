import { computeExamPace, PACE_LIMIT_PER_WEEK } from '@/features/exams/exam-pace';
import type { Exam, Topic } from '@/types';

const TODAY = new Date(2026, 9, 8);
const exam = (date: string): Exam => ({ id: 'e1', name: 'Analisi', courseId: 'c1', date, topicIds: [] });
const topics = (open: number, consolidated = 0): Topic[] =>
  [...Array(open).fill(0), ...Array(consolidated).fill(3)].map((mastery, index) => ({
    id: `t${index}`,
    examId: 'e1',
    title: `t${index}`,
    weight: 1,
    mastery,
    notes: '',
  }));

describe('computeExamPace', () => {
  it('uses 3 topics a week as the limit', () => {
    expect(PACE_LIMIT_PER_WEEK).toBe(3);
  });

  it('is not behind at exactly the limit, behind just above it', () => {
    // 7 days left: 3 topics = 3/week (ok), 4 topics = 4/week (behind).
    expect(computeExamPace(exam('2026-10-15'), topics(3), TODAY).behind).toBe(false);
    expect(computeExamPace(exam('2026-10-15'), topics(4), TODAY).behind).toBe(true);
    // 6 days left: 3 topics = 3.5/week.
    expect(computeExamPace(exam('2026-10-14'), topics(3), TODAY).behind).toBe(true);
  });

  it('counts mastery 3 and 4 as consolidated', () => {
    const pace = computeExamPace(exam('2026-10-15'), topics(1, 5), TODAY);
    expect(pace.toConsolidate).toBe(1);
    expect(pace.behind).toBe(false);
  });

  it('stays calm close to the date when everything is consolidated', () => {
    const pace = computeExamPace(exam('2026-10-09'), topics(0, 4), TODAY);
    expect(pace).toEqual({ toConsolidate: 0, line: 'Tutti gli argomenti consolidati', behind: false });
  });

  it('is behind on the day itself with one topic open', () => {
    const pace = computeExamPace(exam('2026-10-08'), topics(1), TODAY);
    expect(pace.behind).toBe(true);
    expect(pace.line).toBe('1 argomento da consolidare oggi');
  });

  it('is never behind once the exam is past, or without topics', () => {
    expect(computeExamPace(exam('2026-10-01'), topics(10), TODAY).behind).toBe(false);
    expect(computeExamPace(exam('2026-10-10'), [], TODAY)).toEqual({
      toConsolidate: 0,
      line: 'Nessun argomento ancora',
      behind: false,
    });
  });

  it('ignores topics of other exams', () => {
    const other = topics(10).map((topic) => ({ ...topic, examId: 'e2' }));
    expect(computeExamPace(exam('2026-10-15'), other, TODAY).toConsolidate).toBe(0);
  });

  it('phrases the time left', () => {
    expect(computeExamPace(exam('2026-10-09'), topics(2), TODAY).line).toBe(
      '2 argomenti da consolidare entro domani',
    );
    expect(computeExamPace(exam('2026-10-29'), topics(4), TODAY).line).toBe(
      '4 argomenti da consolidare in 3 settimane',
    );
  });
});
