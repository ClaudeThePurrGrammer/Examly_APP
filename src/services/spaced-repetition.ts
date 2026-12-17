import type { ISODate, ReviewGrade, SrsState } from '@/types';

/**
 * SM-2 scheduling, kept pure and deterministic like the study plan: the LLM writes the cards, never
 * decides when they come back. The four grades map onto SM-2's 0–5 quality scale the way Anki does.
 */

export const MIN_EASE = 1.3;
export const INITIAL_EASE = 2.5;

const QUALITY: Record<ReviewGrade, number> = { again: 1, hard: 3, good: 4, easy: 5 };

export function newSrsState(today: ISODate): SrsState {
  return { ease: INITIAL_EASE, intervalDays: 0, repetitions: 0, dueDate: today };
}

/** `YYYY-MM-DD` plus whole days, in UTC so a DST change can never shift the result. */
export function addDays(date: ISODate, days: number): ISODate {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function reviewCard(state: SrsState, grade: ReviewGrade, today: ISODate): SrsState {
  const q = QUALITY[grade];

  // A lapse restarts the card but keeps its ease penalty below, so a hard card keeps coming back sooner.
  const lapsed = q < 3;
  const repetitions = lapsed ? 0 : state.repetitions + 1;
  const intervalDays = lapsed
    ? 1
    : state.repetitions === 0
      ? 1
      : state.repetitions === 1
        ? 6
        : Math.round(state.intervalDays * state.ease);

  const ease = Math.max(MIN_EASE, state.ease + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));

  return { ease, intervalDays, repetitions, dueDate: addDays(today, intervalDays) };
}

export function isDue(state: SrsState, today: ISODate): boolean {
  return state.dueDate <= today;
}
