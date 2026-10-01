import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

export type Countdown = {
  remainingSeconds: number;
  running: boolean;
  toggle: () => void;
  reset: (seconds: number) => void;
};

/**
 * Timestamp-based countdown — never a decrementing counter. `remainingSeconds`
 * is always derived from real wall-clock time (an `endAt` instant) rather
 * than counted down tick by tick, so nothing that stalls or throttles the JS
 * timer (backgrounding the app, locking the phone, a slow frame) causes
 * drift: the moment the app is looked at again, the number is exactly
 * correct, not "off by however long it was away". Pausing shifts `endAt`
 * forward by the paused duration on resume, so the total study time stays
 * exact across any number of pauses.
 */
export function useCountdown(totalSeconds: number, onReachZero?: () => void): Countdown {
  const endAtRef = useRef(Date.now() + totalSeconds * 1000);
  const pausedAtRef = useRef<number | null>(null);
  const firedRef = useRef(false);
  const onReachZeroRef = useRef(onReachZero);
  onReachZeroRef.current = onReachZero;

  const [running, setRunning] = useState(true);
  const [remainingSeconds, setRemainingSeconds] = useState(totalSeconds);

  const computeRemaining = useCallback(() => {
    const now = pausedAtRef.current ?? Date.now();
    return Math.max(0, Math.ceil((endAtRef.current - now) / 1000));
  }, []);

  useEffect(() => {
    if (!running) return;

    const tick = () => {
      const next = computeRemaining();
      setRemainingSeconds(next);
      if (next <= 0 && !firedRef.current) {
        firedRef.current = true;
        setRunning(false);
        onReachZeroRef.current?.();
      }
    };

    tick(); // sync immediately — covers resuming from a pause or the background
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [running, computeRemaining]);

  // A backgrounded JS timer can be throttled or fully paused by the OS for
  // far longer than one tick. Recomputing on return-to-foreground guarantees
  // the displayed number is correct the instant the student looks again,
  // instead of waiting for the next 1s tick (or showing a stale value from
  // before the phone was locked).
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && running) {
        setRemainingSeconds(computeRemaining());
      }
    });
    return () => subscription.remove();
  }, [running, computeRemaining]);

  const toggle = useCallback(() => {
    setRunning((current) => {
      if (computeRemaining() <= 0) return false;
      const next = !current;
      if (next) {
        // Resuming: push the end instant forward by however long this was paused.
        const pausedFor = pausedAtRef.current !== null ? Date.now() - pausedAtRef.current : 0;
        endAtRef.current += pausedFor;
        pausedAtRef.current = null;
      } else {
        pausedAtRef.current = Date.now();
      }
      return next;
    });
  }, [computeRemaining]);

  const reset = useCallback((seconds: number) => {
    endAtRef.current = Date.now() + seconds * 1000;
    pausedAtRef.current = null;
    firedRef.current = false;
    setRemainingSeconds(seconds);
    setRunning(true);
  }, []);

  return { remainingSeconds, running, toggle, reset };
}
