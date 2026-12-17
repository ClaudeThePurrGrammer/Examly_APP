import { StorageKeys, readJSON, updateJSON } from '@/services/storage';
import { applyToTopicMastery } from '@/services/topics.service';
import type { MasteryLevel, QuizAttempt } from '@/types';

/**
 * The one rule for turning a quiz result into padronanza. Used by
 * `/quiz/[topicId]` and by Aurey's in-session "Fammi 3 domande" — one rule,
 * so a quiz taken from inside a study session updates mastery exactly the
 * same way as the dedicated quiz screen.
 *
 * A quiz *measures*, it does not *decide*: the result moves the existing
 * value towards what was measured, by an amount proportional to how much
 * the quiz actually proves. Replacing the value outright — what this did
 * before — meant three questions could take a fully consolidated topic from
 * 100% to 25% because the student slipped on two of them, and it made 2/5
 * and 3/5 land on the same mastery.
 */

/** At this many questions a quiz is trusted completely; below, proportionally less. */
export const QUIZ_FULL_WEIGHT_QUESTIONS = 8;

export function computeMasteryFromQuizResult(
  correctCount: number,
  totalCount: number,
  previousMastery: MasteryLevel,
): MasteryLevel {
  if (totalCount <= 0) return previousMastery;

  // What the quiz measured, on the same 0–4 scale, kept continuous so a
  // 3/5 and a 2/5 don't collapse onto the same number before weighting.
  const measured = (correctCount / totalCount) * 4;
  const weight = Math.min(1, totalCount / QUIZ_FULL_WEIGHT_QUESTIONS);
  const blended = previousMastery + (measured - previousMastery) * weight;

  return Math.min(4, Math.max(0, Math.round(blended))) as MasteryLevel;
}

export async function getQuizAttempts(): Promise<QuizAttempt[]> {
  return readJSON<QuizAttempt[]>(StorageKeys.quizAttempts, []);
}

let attemptCounter = 0;

/**
 * Computes the new mastery from the topic's current one and persists it in
 * a single queued update, so two quizzes finishing at once can't overwrite
 * each other.
 */
export async function applyQuizResultToMastery(
  topicId: string,
  correctCount: number,
  totalCount: number,
): Promise<MasteryLevel> {
  let masteryBefore: MasteryLevel = 0;
  const written = await applyToTopicMastery(topicId, (previous) => {
    masteryBefore = previous;
    return computeMasteryFromQuizResult(correctCount, totalCount, previous);
  });

  // Recorded so the topic stops reading "non verificato"; only when the
  // topic still exists and a question was actually answered (DB: 1–50).
  if (written !== null && totalCount > 0) {
    const attempt: QuizAttempt = {
      id: `quiz-${Date.now().toString(36)}-${attemptCounter++}`,
      topicId,
      questionCount: totalCount,
      correctCount,
      masteryBefore,
      masteryAfter: written,
      createdAt: new Date().toISOString(),
    };
    await updateJSON<QuizAttempt[]>(StorageKeys.quizAttempts, [], (attempts) => [...attempts, attempt]);
  }

  // The topic vanished mid-quiz (deleted exam): report what the quiz alone
  // would have said rather than throwing at the end of a finished quiz.
  return written ?? computeMasteryFromQuizResult(correctCount, totalCount, 0);
}
