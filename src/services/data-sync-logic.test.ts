import {
  EMPTY_DATA,
  fromServerRows,
  keepIds,
  toServerRows,
  type LocalData,
} from '@/services/data-sync-logic';

const uuid = (id: string) => `00000000-0000-4000-8000-${id.padStart(12, '0').slice(-12)}`;

const data: LocalData = {
  ...EMPTY_DATA,
  courses: [{ id: '1', name: 'Prog 2' }],
  exams: [{ id: '2', name: 'Prog 2', courseId: '1', date: '2027-02-01', credits: 9, topicIds: ['3'] }],
  topics: [{ id: '3', examId: '2', title: 'Generics', weight: 0.5, mastery: 2, notes: '' }],
  sessions: [
    {
      id: '4',
      topicId: '3',
      examId: '2',
      title: 'Ripasso',
      date: '2027-01-10',
      durationMinutes: 45,
      status: 'done',
      rating: 4,
    },
  ],
};

describe('data sync mapping', () => {
  it('maps ids, keeps parents before children and fills the completion time of a done session', () => {
    const rows = toServerRows(data, 'u1', uuid);
    expect(rows.exams[0].course_id).toBe(uuid('1'));
    expect(rows.study_sessions[0].completed_at).toBe('2027-01-10T12:00:00.000Z');
    expect(rows.study_sessions[0].rating).toBe(4);
  });

  it('drops rows the database would refuse instead of failing the batch', () => {
    const rows = toServerRows(
      {
        ...data,
        exams: [
          ...data.exams,
          { id: '9', name: 'Orfano', courseId: 'nope', date: '2027-02-01', topicIds: [] },
        ],
        topics: [
          ...data.topics,
          { id: '8', examId: '9', title: 'X', weight: 1, mastery: 7 as never, notes: '' },
        ],
      },
      'u1',
      uuid,
    );
    expect(rows.exams).toHaveLength(1);
    expect(rows.topics).toHaveLength(1);
  });

  it('round-trips through the server shape and rebuilds topicIds', () => {
    const rows = toServerRows(data, 'u1', uuid);
    const back = fromServerRows({
      courses: rows.courses,
      exams: rows.exams,
      topics: rows.topics,
      deadlines: rows.deadlines,
      lessons: rows.lessons,
      personal_tasks: rows.personal_tasks,
      study_sessions: rows.study_sessions,
      quiz_attempts: rows.quiz_attempts,
    });
    expect(back.exams[0].topicIds).toEqual([uuid('3')]);
    expect(back.sessions[0].examId).toBe(uuid('2'));
  });
});

describe('keepIds', () => {
  it('keeps the server copy of a local row that was dropped from the upload as invalid', () => {
    const withOrphan: LocalData = {
      ...data,
      exams: [...data.exams, { id: '9', name: 'Orfano', courseId: 'nope', date: '2027-02-01', topicIds: [] }],
    };
    expect(toServerRows(withOrphan, 'u1', uuid).exams.map((r) => r.id)).not.toContain(uuid('9'));
    const keep = keepIds(withOrphan, uuid);
    expect(keep.exams.has(uuid('9'))).toBe(true);
    expect(keep.exams.has(uuid('2'))).toBe(true);
    expect(keep.study_sessions.has(uuid('4'))).toBe(true);
    expect(keep.personal_tasks.size).toBe(0);
  });
});
