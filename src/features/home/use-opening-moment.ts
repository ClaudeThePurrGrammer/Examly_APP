import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { evaluateMilestones } from '@/features/home/milestones';
import { StorageKeys, readJSON, writeJSON } from '@/services/storage';
import { toISODate } from '@/utils/date';

export type OpeningMoment = {
  /**
   * True only the first time Home is opened on a given day. The focus card
   * uses it to enter with its animation once, instead of replaying every
   * time the student comes back from another tab.
   */
  firstOpenToday: boolean;
  /** Quiet milestone lines for today, if any — see `milestones.ts`. */
  milestones: string[];
};

/**
 * The little bit of "what day is it, and is this the first look" Home needs
 * for its opening moment. Never blocks: it starts as "not the first open,
 * no milestones" and fills in a tick later, so nothing waits on storage.
 */
export function useOpeningMoment(): OpeningMoment {
  const [firstOpenToday, setFirstOpenToday] = useState(false);
  const [milestones, setMilestones] = useState<string[]>([]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      (async () => {
        const today = toISODate(new Date());
        const lastOpened = await readJSON<string | null>(StorageKeys.homeLastOpenedOn, null);
        if (cancelled) return;

        // Set on every focus, not only when it becomes true: the storage
        // flag flips after the first open, but the React state used to stay
        // `true` for the rest of the session, so the opening line and its
        // entrance animation replayed on every single return to Home —
        // exactly what this hook exists to avoid.
        setFirstOpenToday(lastOpened !== today);

        if (lastOpened !== today) {
          await writeJSON(StorageKeys.homeLastOpenedOn, today);
        }

        const lines = await evaluateMilestones();
        if (!cancelled) setMilestones(lines);
      })().catch(() => {
        // Unreadable storage only costs the opening flourish, never the screen.
      });

      return () => {
        cancelled = true;
      };
    }, []),
  );

  return { firstOpenToday, milestones };
}
