import { examIdsNeedingMaterial, examNeedsMaterial } from '@/features/exams/exam-setup';
import type { MasteryLevel } from '@/types';

type Draft = { title: string; mastery: MasteryLevel; notes: string };

const starter = (title: string, extra: Partial<Omit<Draft, 'title'>> = {}): Draft => ({
  title,
  mastery: 0,
  notes: '',
  ...extra,
});

const STARTERS = ['Fondamenti', 'Esercitazioni', 'Approfondimento', 'Ripasso generale'].map((title) =>
  starter(title),
);

describe('examNeedsMaterial', () => {
  it('asks for a source when the exam only has its generic starter topics', () => {
    expect(examNeedsMaterial({ materialCount: 0, topics: STARTERS })).toBe(true);
  });

  it('asks for one when the exam has no topics at all yet', () => {
    expect(examNeedsMaterial({ materialCount: 0, topics: [] })).toBe(true);
  });

  it('is satisfied by one analysed material', () => {
    expect(examNeedsMaterial({ materialCount: 1, topics: STARTERS })).toBe(false);
  });

  it('is satisfied by the topics a programme produced', () => {
    const topics = [starter('Probabilità condizionata'), starter('Variabili aleatorie')];
    expect(examNeedsMaterial({ materialCount: 0, topics })).toBe(false);
  });

  it('is satisfied by a topic the student wrote next to the starters', () => {
    const topics = [...STARTERS, starter('Limiti')];
    expect(examNeedsMaterial({ materialCount: 0, topics })).toBe(false);
  });

  it('is satisfied once a starter topic has been worked on', () => {
    const withMastery = [starter('Fondamenti', { mastery: 1 }), ...STARTERS.slice(1)];
    const withNotes = [starter('Fondamenti', { notes: 'da rivedere' }), ...STARTERS.slice(1)];
    expect(examNeedsMaterial({ materialCount: 0, topics: withMastery })).toBe(false);
    expect(examNeedsMaterial({ materialCount: 0, topics: withNotes })).toBe(false);
  });

  it('ignores whitespace-only notes, as the starter check does', () => {
    const topics = [starter('Fondamenti', { notes: '   ' }), ...STARTERS.slice(1)];
    expect(examNeedsMaterial({ materialCount: 0, topics })).toBe(true);
  });
});

describe('examIdsNeedingMaterial', () => {
  const forExam = (examId: string) => STARTERS.map((topic) => ({ ...topic, examId }));
  const topics = [
    ...forExam('a'),
    ...forExam('b'),
    ...forExam('c'),
    ...forExam('d'),
    { ...starter('Limiti'), examId: 'd' },
  ];

  it('lists only the exams with nothing loaded', () => {
    const ids = examIdsNeedingMaterial({
      examIds: ['a', 'b', 'c', 'd'],
      topics,
      materialExamIds: ['c', 'c', undefined],
    });
    expect([...ids].sort()).toEqual(['a', 'b']);
  });

  it('keeps an exam that has no topic rows yet on the list', () => {
    const ids = examIdsNeedingMaterial({ examIds: ['zzz'], topics: [], materialExamIds: [] });
    expect(ids.has('zzz')).toBe(true);
  });
});
