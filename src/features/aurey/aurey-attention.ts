import { computeExamProgress } from '@/services/progress.service';
import { getExams } from '@/services/semester.service';
import { getSessions } from '@/services/sessions.service';
import { StorageKeys, readJSON, writeJSON } from '@/services/storage';
import { ensureTopicsForExams } from '@/services/topics.service';
import type { ISODate } from '@/types';
import { addDays, toISODate } from '@/utils/date';

/**
 * Whether Aurey has something worth a quiet dot on her bubble.
 *
 * Deliberately narrow: only conditions that are true, checkable on this
 * device with no network, and that a student would actually want flagged.
 * No push notifications, nothing that opens itself — the dot is the whole
 * signal, and tapping the bubble is the only way it ever says anything.
 */

/** Preparation below this, with the exam almost here, is worth mentioning. */
const LOW_PREPARATION = 0.5;
const IMMINENT_DAYS = 3;

export type AureyAttention = {
  /** Show the dot. */
  active: boolean;
  /** Why — short, for the bubble's accessibility label. Empty when inactive. */
  reason: string;
};

const NONE: AureyAttention = { active: false, reason: '' };

async function dismissedToday(today: ISODate): Promise<boolean> {
  const dismissedOn = await readJSON<string | null>(StorageKeys.aureyAttentionDismissedOn, null);
  return dismissedOn === today;
}

/**
 * Called when the bubble is opened: the dot goes away for the rest of the
 * day rather than forever, so a condition that still holds tomorrow can
 * quietly come back instead of nagging within the same session.
 */
export async function dismissAureyAttention(): Promise<void> {
  await writeJSON(StorageKeys.aureyAttentionDismissedOn, toISODate(new Date()));
}

export async function evaluateAureyAttention(): Promise<AureyAttention> {
  const today = toISODate(new Date());
  if (await dismissedToday(today)) return NONE;

  const yesterday = toISODate(addDays(new Date(), -1));

  const [sessions, exams] = await Promise.all([getSessions(), getExams()]);

  const skippedYesterday = sessions.some(
    (session) => session.status === 'skipped' && session.date === yesterday,
  );
  if (skippedYesterday) {
    return { active: true, reason: 'una sessione saltata ieri' };
  }

  if (exams.length > 0) {
    const topics = await ensureTopicsForExams(exams);
    const imminentAndBehind = exams.some((exam) => {
      const progress = computeExamProgress(exam, topics);
      return (
        progress.daysLeft >= 0 &&
        progress.daysLeft <= IMMINENT_DAYS &&
        progress.completion < LOW_PREPARATION
      );
    });
    if (imminentAndBehind) {
      return { active: true, reason: 'un esame vicino con preparazione bassa' };
    }
  }

  return NONE;
}
