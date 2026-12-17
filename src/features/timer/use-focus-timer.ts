import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  idleTimer,
  resetTimer,
  setTimerLength,
  settleTimer,
  timerRemainingSeconds,
  timerRemainingShare,
  toggleTimer,
  type FocusTimerPhase,
  type FocusTimerState,
} from '@/features/timer/focus-timer';

export type FocusTimer = {
  phase: FocusTimerPhase;
  totalSeconds: number;
  remainingSeconds: number;
  /** 1 → 0, for the ring. */
  remainingShare: number;
  toggle: () => void;
  reset: () => void;
  setLength: (totalSeconds: number) => void;
};

/**
 * React side of `focus-timer.ts`. While a run is going it reads the clock four times a second (so
 * the display is never more than a quarter of a second late) and again whenever the app comes back
 * to the foreground; `onFinish` fires once, when the end is reached with the page open.
 */
export function useFocusTimer(initialSeconds: number, onFinish?: () => void): FocusTimer {
  const [state, setState] = useState<FocusTimerState>(() => idleTimer(initialSeconds));
  const [now, setNow] = useState(() => Date.now());
  const onFinishRef = useRef(onFinish);

  useEffect(() => {
    onFinishRef.current = onFinish;
  });

  const endAt = state.phase === 'running' ? state.endAt : null;

  useEffect(() => {
    if (endAt === null) return;
    let finished = false;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (!finished && time >= endAt) {
        finished = true;
        setState((current) => settleTimer(current, time));
        onFinishRef.current?.();
      }
    };
    const id = setInterval(tick, 250);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') tick();
    });
    return () => {
      clearInterval(id);
      subscription.remove();
    };
  }, [endAt]);

  // Event handlers set the clock together with the state, so the first frame of a run is exact.
  const toggle = () => {
    const time = Date.now();
    setNow(time);
    setState((current) => toggleTimer(current, time));
  };

  const reset = () => setState((current) => resetTimer(current));

  const setLength = (totalSeconds: number) => setState((current) => setTimerLength(current, totalSeconds));

  return {
    phase: state.phase,
    totalSeconds: state.totalSeconds,
    remainingSeconds: timerRemainingSeconds(state, now),
    remainingShare: timerRemainingShare(state, now),
    toggle,
    reset,
    setLength,
  };
}
