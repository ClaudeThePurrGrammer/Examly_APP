jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import { computeMasteryFromQuizResult, QUIZ_FULL_WEIGHT_QUESTIONS } from '@/services/quiz-scoring';

describe('computeMasteryFromQuizResult', () => {
  it('moves 25% to 50% on 3 right out of 5 (v2 note)', () => {
    expect(computeMasteryFromQuizResult(3, 5, 1)).toBe(2);
  });

  it('separates 2/5 from 3/5 starting from the same mastery', () => {
    expect(computeMasteryFromQuizResult(2, 5, 1)).not.toBe(computeMasteryFromQuizResult(3, 5, 1));
  });

  it('trusts a quiz fully from 8 questions', () => {
    expect(QUIZ_FULL_WEIGHT_QUESTIONS).toBe(8);
    expect(computeMasteryFromQuizResult(0, 8, 4)).toBe(0);
    expect(computeMasteryFromQuizResult(8, 8, 0)).toBe(4);
    expect(computeMasteryFromQuizResult(10, 10, 0)).toBe(4);
  });

  it('does not let a short quiz wipe a consolidated topic', () => {
    expect(computeMasteryFromQuizResult(1, 3, 4)).toBeGreaterThanOrEqual(2);
  });

  it('stays within 0 and 4', () => {
    expect(computeMasteryFromQuizResult(0, 5, 0)).toBe(0);
    expect(computeMasteryFromQuizResult(5, 5, 4)).toBe(4);
  });

  it('keeps the previous mastery when there are no questions', () => {
    expect(computeMasteryFromQuizResult(0, 0, 3)).toBe(3);
  });
});
