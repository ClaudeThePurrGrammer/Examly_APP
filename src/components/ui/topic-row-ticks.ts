/**
 * Mastery percent (0-100, i.e. mastery level / 4) -> how many of the 4 ticks
 * are filled. Rounded so it lines up with the 5 stored levels (0/25/50/75/100)
 * and with `topicStatus` in progress.service (<=1 attenzione, 2 in-corso, >=3
 * consolidato) without a second set of thresholds to keep in sync.
 */
export function masteryToTicks(masteryPercent: number): 0 | 1 | 2 | 3 | 4 {
  if (!Number.isFinite(masteryPercent)) return 0;
  const filled = Math.round((Math.min(100, Math.max(0, masteryPercent)) / 100) * 4);
  return filled as 0 | 1 | 2 | 3 | 4;
}
