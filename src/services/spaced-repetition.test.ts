import {
  addDays,
  INITIAL_EASE,
  isDue,
  MIN_EASE,
  newSrsState,
  reviewCard,
} from '@/services/spaced-repetition';

const TODAY = '2026-10-29';

describe('reviewCard', () => {
  it('walks 1 day, 6 days, then multiplies by ease on good answers', () => {
    const first = reviewCard(newSrsState(TODAY), 'good', TODAY);
    expect(first.intervalDays).toBe(1);
    expect(first.dueDate).toBe('2026-10-30');

    const second = reviewCard(first, 'good', TODAY);
    expect(second.intervalDays).toBe(6);

    const third = reviewCard(second, 'good', TODAY);
    expect(third.intervalDays).toBe(Math.round(6 * second.ease));
    expect(third.repetitions).toBe(3);
  });

  it('keeps ease on good, raises it on easy, lowers it on hard', () => {
    const start = newSrsState(TODAY);
    expect(reviewCard(start, 'good', TODAY).ease).toBeCloseTo(INITIAL_EASE);
    expect(reviewCard(start, 'easy', TODAY).ease).toBeGreaterThan(INITIAL_EASE);
    expect(reviewCard(start, 'hard', TODAY).ease).toBeLessThan(INITIAL_EASE);
  });

  it('resets repetitions on again but keeps the card due tomorrow', () => {
    const mature = { ease: 2.5, intervalDays: 30, repetitions: 5, dueDate: TODAY };
    const lapsed = reviewCard(mature, 'again', TODAY);
    expect(lapsed.repetitions).toBe(0);
    expect(lapsed.intervalDays).toBe(1);
    expect(lapsed.ease).toBeLessThan(2.5);
  });

  it('never drops ease below the floor', () => {
    let state = newSrsState(TODAY);
    for (let i = 0; i < 20; i++) state = reviewCard(state, 'again', TODAY);
    expect(state.ease).toBe(MIN_EASE);
  });
});

describe('dates', () => {
  it('adds days across month and year ends', () => {
    expect(addDays('2026-10-29', 3)).toBe('2026-11-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('treats a card as due on or before today', () => {
    const card = newSrsState(TODAY);
    expect(isDue(card, TODAY)).toBe(true);
    expect(isDue(card, '2026-10-28')).toBe(false);
  });
});
