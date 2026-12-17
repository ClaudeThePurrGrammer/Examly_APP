import {
  formatTimerClock,
  idleTimer,
  resetTimer,
  setTimerLength,
  settleTimer,
  timerRemainingSeconds,
  timerRemainingShare,
  toggleTimer,
} from '@/features/timer/focus-timer';

const MIN = 60;
const T0 = 1_800_000_000_000;

describe('focus timer', () => {
  it('starts idle with the whole length left', () => {
    const state = idleTimer(25 * MIN);
    expect(state.phase).toBe('idle');
    expect(timerRemainingSeconds(state, T0)).toBe(25 * MIN);
    expect(timerRemainingShare(state, T0)).toBe(1);
  });

  it('counts from the wall clock while running', () => {
    const running = toggleTimer(idleTimer(25 * MIN), T0);
    expect(running.phase).toBe('running');
    expect(timerRemainingSeconds(running, T0 + 61_000)).toBe(25 * MIN - 61);
    // Rounded up: half a second left still reads one second.
    expect(timerRemainingSeconds(running, T0 + 25 * MIN * 1000 - 500)).toBe(1);
  });

  it('keeps the time left across a pause, however long the pause', () => {
    const running = toggleTimer(idleTimer(10 * MIN), T0);
    const paused = toggleTimer(running, T0 + 4 * MIN * 1000);
    expect(paused.phase).toBe('paused');
    expect(timerRemainingSeconds(paused, T0 + 60 * MIN * 1000)).toBe(6 * MIN);

    const resumed = toggleTimer(paused, T0 + 60 * MIN * 1000);
    expect(resumed.phase).toBe('running');
    expect(timerRemainingSeconds(resumed, T0 + 62 * MIN * 1000)).toBe(4 * MIN);
  });

  it('finishes at the end instant and starts again from the full length', () => {
    const running = toggleTimer(idleTimer(15 * MIN), T0);
    const end = T0 + 15 * MIN * 1000;
    expect(settleTimer(running, end - 1).phase).toBe('running');
    const done = settleTimer(running, end);
    expect(done.phase).toBe('done');
    expect(timerRemainingSeconds(done, end + 5000)).toBe(0);

    const again = toggleTimer(done, end + 10_000);
    expect(again.phase).toBe('running');
    expect(timerRemainingSeconds(again, end + 10_000)).toBe(15 * MIN);
  });

  it('settles a timer that ran out while nobody looked before pausing it', () => {
    const running = toggleTimer(idleTimer(1 * MIN), T0);
    // The main button pressed after the end: it starts a new run instead of pausing a finished one.
    const next = toggleTimer(running, T0 + 5 * MIN * 1000);
    expect(next.phase).toBe('running');
    expect(timerRemainingSeconds(next, T0 + 5 * MIN * 1000)).toBe(1 * MIN);
  });

  it('changes length only when not in a run, and resets to the length chosen', () => {
    const idle = idleTimer(25 * MIN);
    expect(setTimerLength(idle, 45 * MIN)).toEqual(idleTimer(45 * MIN));

    const running = toggleTimer(idle, T0);
    expect(setTimerLength(running, 60 * MIN)).toBe(running);
    const paused = toggleTimer(running, T0 + 1000);
    expect(setTimerLength(paused, 60 * MIN)).toBe(paused);

    expect(resetTimer(paused)).toEqual(idleTimer(25 * MIN));
  });

  it('formats the clock like the session timer', () => {
    expect(formatTimerClock(25 * MIN)).toBe('25:00');
    expect(formatTimerClock(9 * MIN + 59)).toBe('9:59');
    expect(formatTimerClock(5)).toBe('0:05');
    expect(formatTimerClock(-3)).toBe('0:00');
  });
});
