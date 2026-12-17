import { useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

import { ADD } from '@/constants/copy';
import {
  dismissNameError,
  gateErrorFor,
  guardedSave,
  type GateError,
  type SaveGuard,
  type Summary,
} from '@/features/add/add-logic';
import { useShake } from '@/features/onboarding/onboarding-ui';

export type { GateError };

/**
 * What happens when Salva is pressed on an incomplete sheet: the first
 * missing requirement becomes an error under its own field and, if it is the
 * name, that field shakes. Nothing is saved, and nothing is disabled — the
 * helper line already said what was missing before the press.
 */
export function useAddGate() {
  const shake = useShake();
  const [error, setError] = useState<GateError>(null);
  // Set when a save starts and left set once it succeeds: the confirmation
  // screen is on top, but the form underneath must never write a second time.
  const guard = useRef<SaveGuard>({ busy: false });
  // Failed Salva presses so far: the lesson's time error stays live after the first.
  const [attempts, setAttempts] = useState(0);

  const show = (next: NonNullable<GateError>) => {
    setError(next);
    AccessibilityInfo.announceForAccessibility(next.message);
  };

  /** `true` when the summary is valid and the caller may go on to save. */
  const check = (summary: Summary): boolean => {
    const next = gateErrorFor(summary);
    if (!next) return true;
    show(next);
    setAttempts((count) => count + 1);
    if (next.field === 'name') shake.run();
    return false;
  };

  /**
   * Runs the write once. A success keeps the guard closed (use `reopen` for
   * "Aggiungine un altro"); a failure reopens it and shows a visible error.
   */
  const save = async (action: () => Promise<void>): Promise<void> => {
    if ((await guardedSave(guard.current, action)) === 'failed') {
      show({ field: 'save', message: ADD.saveError });
    }
  };

  return {
    error,
    attempts,
    check,
    save,
    /** A fresh sheet: the guard opens and the attempts start over (new round, new kind). */
    reopen: () => {
      guard.current.busy = false;
      setAttempts(0);
    },
    /** Typing in the name only dismisses a name error… */
    clearName: () => setError(dismissNameError),
    /** …while choosing a date, a time or a course dismisses whatever was showing. */
    clear: () => setError(null),
    shakeStyle: shake.style,
  };
}
