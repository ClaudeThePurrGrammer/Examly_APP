import { useEffect, useRef, useState } from 'react';

import { useReducedMotion } from '@/components/ui/use-reduced-motion';

/**
 * Counts from one number to another over a short window, for the rare
 * moment where the *change* in a figure is the point — the mastery a
 * session just moved, not the mastery itself.
 *
 * Driven on the JS thread with `requestAnimationFrame`: this animates text
 * content, which no worklet can do on the UI thread without swapping
 * `Text` for an animated `TextInput`, and one short count-up on an
 * otherwise-static screen isn't worth that trade. Under reduced motion it
 * doesn't animate at all — the final value is simply there.
 */
export function useCountUp(from: number, to: number, durationMs = 700, delayMs = 0): number {
  const reducedMotion = useReducedMotion();
  const [value, setValue] = useState(reducedMotion ? to : from);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    // Nothing to animate — land on the final value on the next frame
    // rather than synchronously, which would cascade a render from inside
    // the effect.
    if (reducedMotion || from === to) {
      frame.current = requestAnimationFrame(() => setValue(to));
      return () => {
        if (frame.current !== null) cancelAnimationFrame(frame.current);
      };
    }

    const started = Date.now() + delayMs;
    const step = () => {
      const elapsed = Date.now() - started;
      const progress = Math.min(1, Math.max(0, elapsed / durationMs));
      // Ease out: most of the distance early, settling into the final value.
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(from + (to - from) * eased));
      if (progress < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);

    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [from, to, durationMs, delayMs, reducedMotion]);

  return value;
}
