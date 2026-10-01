import { milestonePreparation, milestoneWeakTopicsCleared } from '@/constants/copy';
import { computeExamProgress } from '@/services/progress.service';
import { getExams } from '@/services/semester.service';
import { StorageKeys, readJSON, writeJSON } from '@/services/storage';
import { ensureTopicsForExams } from '@/services/topics.service';
import type { ISODate } from '@/types';
import { toISODate } from '@/utils/date';

/**
 * Quiet milestones.
 *
 * Something real happened — an exam crossed a preparation threshold, or the
 * last weak topic on it got reviewed — so Home says one line about it for
 * the rest of the day. Never a popup, never a badge, never a streak: the
 * student is told once, in passing, and it's gone tomorrow.
 *
 * Crossing is the whole point, so this compares against what was true the
 * last time we looked. A student who has been at 80% for a week gets
 * nothing; the one who goes from 74% to 76% today gets a line.
 */

const THRESHOLDS = [50, 75, 90];
/** At or above this a topic counts as no longer "weak" (mastery 3 of 4). */
const WEAK_BELOW = 75;

type MilestoneMemory = {
  /** Highest threshold already announced per exam id. */
  announced: Record<string, number>;
  /** Exam ids whose weak topics were already reported cleared. */
  cleared: string[];
  /** The day the lines below belong to. */
  day: ISODate | null;
  /** What to show today, already rendered as sentences. */
  linesForDay: string[];
};

const EMPTY_MEMORY: MilestoneMemory = { announced: {}, cleared: [], day: null, linesForDay: [] };

/**
 * Evaluates today's milestones and returns the lines Home should show.
 *
 * Safe to call on every focus: within a day it returns what it already
 * decided, so a line doesn't appear and vanish as the screen reloads.
 */
export async function evaluateMilestones(): Promise<string[]> {
  const today = toISODate(new Date());
  const memory = await readJSON<MilestoneMemory>(StorageKeys.homeMilestones, EMPTY_MEMORY);

  const exams = await getExams();
  if (exams.length === 0) return memory.day === today ? memory.linesForDay : [];

  const topics = await ensureTopicsForExams(exams);

  const announced = { ...memory.announced };
  const cleared = new Set(memory.cleared);
  const fresh: string[] = [];

  for (const exam of exams) {
    const examTopics = topics.filter((topic) => topic.examId === exam.id);
    if (examTopics.length === 0) continue;

    const percent = Math.round(computeExamProgress(exam, topics).completion * 100);
    const highestCrossed = THRESHOLDS.filter((threshold) => percent >= threshold).pop() ?? 0;
    const alreadyAnnounced = announced[exam.id] ?? 0;

    if (highestCrossed > alreadyAnnounced) {
      announced[exam.id] = highestCrossed;
      fresh.push(milestonePreparation(exam.name, percent));
    }

    const noWeakTopics = examTopics.every(
      (topic) => Math.round((topic.mastery / 4) * 100) >= WEAK_BELOW,
    );
    if (noWeakTopics && !cleared.has(exam.id)) {
      cleared.add(exam.id);
      fresh.push(milestoneWeakTopicsCleared(exam.name));
    }
    // Slipping back below re-arms the line, so it can be earned again.
    if (!noWeakTopics) cleared.delete(exam.id);
  }

  const sameDay = memory.day === today;
  const linesForDay = sameDay ? [...memory.linesForDay, ...fresh] : fresh;

  await writeJSON<MilestoneMemory>(StorageKeys.homeMilestones, {
    announced,
    cleared: Array.from(cleared),
    day: today,
    linesForDay,
  });

  return linesForDay;
}
