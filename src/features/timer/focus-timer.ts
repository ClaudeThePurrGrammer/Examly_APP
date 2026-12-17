/**
 * The free focus timer (the "Timer" page), as pure state: no React, no clock of its own. Every
 * function takes `now` (ms since the epoch) so the time left always comes from the wall clock, never
 * from a counter that ticks down, and a phone locked for ten minutes shows the right number the
 * moment it is looked at again (same rule as the session's `useCountdown`).
 *
 * Nothing here is saved: this timer does not create study sessions and does not touch the plan.
 */

export type FocusTimerState =
  | { phase: 'idle'; totalSeconds: number }
  | { phase: 'running'; totalSeconds: number; endAt: number }
  | { phase: 'paused'; totalSeconds: number; remainingMs: number }
  | { phase: 'done'; totalSeconds: number };

export type FocusTimerPhase = FocusTimerState['phase'];

/** A fresh timer of `totalSeconds`, not started. */
export function idleTimer(totalSeconds: number): FocusTimerState {
  return { phase: 'idle', totalSeconds: Math.max(1, Math.round(totalSeconds)) };
}

/** Chooses another length. Only while the timer has not started (or has finished): a run keeps its own. */
export function setTimerLength(state: FocusTimerState, totalSeconds: number): FocusTimerState {
  if (state.phase === 'running' || state.phase === 'paused') return state;
  return idleTimer(totalSeconds);
}

/** A running timer whose end has passed becomes `done`; any other state is returned as it is. */
export function settleTimer(state: FocusTimerState, now: number): FocusTimerState {
  if (state.phase === 'running' && now >= state.endAt) {
    return { phase: 'done', totalSeconds: state.totalSeconds };
  }
  return state;
}

/** The one main button: start (or start again), pause, resume. */
export function toggleTimer(state: FocusTimerState, now: number): FocusTimerState {
  const current = settleTimer(state, now);
  if (current.phase === 'running') {
    return { phase: 'paused', totalSeconds: current.totalSeconds, remainingMs: current.endAt - now };
  }
  if (current.phase === 'paused') {
    return { phase: 'running', totalSeconds: current.totalSeconds, endAt: now + current.remainingMs };
  }
  // Not started, or finished: a new run of the full length.
  return { phase: 'running', totalSeconds: current.totalSeconds, endAt: now + current.totalSeconds * 1000 };
}

/** "Azzera": back to the full length, not started. */
export function resetTimer(state: FocusTimerState): FocusTimerState {
  return idleTimer(state.totalSeconds);
}

/** Whole seconds left, rounded up: "0:01" is shown until the very end, never "0:00" too early. */
export function timerRemainingSeconds(state: FocusTimerState, now: number): number {
  if (state.phase === 'idle') return state.totalSeconds;
  if (state.phase === 'running') return Math.max(0, Math.ceil((state.endAt - now) / 1000));
  if (state.phase === 'paused') return Math.max(0, Math.ceil(state.remainingMs / 1000));
  return 0;
}

/** Share of the length still left, 1 → 0: what the ring shows. */
export function timerRemainingShare(state: FocusTimerState, now: number): number {
  return timerRemainingSeconds(state, now) / state.totalSeconds;
}

/** "25:00", "9:59", "0:05": minutes are not padded, as on the session's clock. */
export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
