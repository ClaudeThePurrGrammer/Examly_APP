// `sortByPriority` lives next to the storage-backed service; the native module is stubbed.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import { weakestTopicsFor } from '@/features/aurey/aurey-context-core';
import type { Topic } from '@/types';

const topic = (id: string, examId: string, mastery: 0 | 1 | 2 | 3 | 4): Topic => ({
  id,
  examId,
  title: `Argomento ${id}`,
  weight: 1,
  mastery,
  notes: '',
});

const topics = [topic('a1', 'A', 3), topic('a2', 'A', 1), topic('b1', 'B', 2), topic('b2', 'B', 0)];

describe('weakestTopicsFor', () => {
  it('reads the exam on screen, not the focus exam', () => {
    const result = weakestTopicsFor(topics, { id: 'B' }, { id: 'A' });
    expect(result.map((t) => t.title)).toEqual(['Argomento b2', 'Argomento b1']);
  });

  it('falls back to the focus exam when no exam is on screen', () => {
    const result = weakestTopicsFor(topics, null, { id: 'A' });
    expect(result.map((t) => t.title)).toEqual(['Argomento a2', 'Argomento a1']);
  });

  it('is empty when there is neither', () => {
    expect(weakestTopicsFor(topics, null, null)).toEqual([]);
  });
});
