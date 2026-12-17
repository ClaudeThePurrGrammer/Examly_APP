import { topicStatus, type TopicStatus } from '@/services/progress.service';
import type { MasteryLevel } from '@/types';

/**
 * Pure logic of the Progressi screen (distribution by status, filters, short
 * exam names). Kept out of the components so the rules are testable and the
 * thresholds are never written a second time: the status of a topic always
 * comes from `topicStatus` (<=1 attenzione, 2 in-corso, >=3 consolidato),
 * which is what the board's `lvlOf` does too.
 */

/** Weakest first, the order of the hero's segments and legend. */
export const STATUS_ORDER: readonly TopicStatus[] = ['attenzione', 'in-corso', 'consolidato'];

export type StatusCounts = Record<TopicStatus, number>;

/** How many topics sit in each status bucket. */
export function countByStatus(topics: readonly { mastery: MasteryLevel }[]): StatusCounts {
  const counts: StatusCounts = { attenzione: 0, 'in-corso': 0, consolidato: 0 };
  for (const topic of topics) counts[topicStatus(topic.mastery).status] += 1;
  return counts;
}

/** Legend text of one bucket: "3 da attenzione", "2 in corso", "5 consolidati". */
export function legendLabel(status: TopicStatus, count: number): string {
  if (status === 'attenzione') return `${count} da attenzione`;
  if (status === 'in-corso') return `${count} in corso`;
  return `${count} ${count === 1 ? 'consolidato' : 'consolidati'}`;
}

/** Spoken summary of the segmented bar (it is a picture, so it needs a label). */
export function distributionAria(counts: StatusCounts): string {
  return `Argomenti: ${STATUS_ORDER.map((status) => legendLabel(status, counts[status])).join(', ')}`;
}

/** Page eyebrow: "3 esami · 13 argomenti" (singular-aware). */
export function eyebrowLabel(examCount: number, topicCount: number): string {
  const exams = `${examCount} ${examCount === 1 ? 'esame' : 'esami'}`;
  if (topicCount === 0) return exams;
  return `${exams} · ${topicCount} ${topicCount === 1 ? 'argomento' : 'argomenti'}`;
}

/** Sentence under "Preparazione media": says which exams the average covers. */
export function heroCaption(upcomingExamCount: number): string {
  if (upcomingExamCount <= 0) return 'Nessun esame ancora da sostenere.';
  if (upcomingExamCount === 1) return 'Sugli argomenti dell’esame ancora da sostenere.';
  return `Sugli argomenti dei ${upcomingExamCount} esami ancora da sostenere.`;
}

export type TopicFilter = {
  /** `null` = every exam. */
  examId: string | null;
  /** `null` = every status. */
  status: TopicStatus | null;
};

/** Keeps the entries that match both the exam chip and the legend level. Order is preserved. */
export function filterTopicEntries<T extends { topic: { examId: string; mastery: MasteryLevel } }>(
  entries: readonly T[],
  filter: TopicFilter,
): T[] {
  return entries.filter(
    (entry) =>
      (filter.examId === null || entry.topic.examId === filter.examId) &&
      (filter.status === null || topicStatus(entry.topic.mastery).status === filter.status),
  );
}

/** Tapping the active legend entry clears the filter; any other one selects it. */
export function toggleStatus(current: TopicStatus | null, picked: TopicStatus): TopicStatus | null {
  return current === picked ? null : picked;
}

/** The list opens on this many topics; "Mostra tutti (N)" reveals the rest. */
export const COLLAPSED_TOPIC_COUNT = 5;

export function visibleTopics<T>(items: readonly T[], showAll: boolean): T[] {
  return showAll ? [...items] : items.slice(0, COLLAPSED_TOPIC_COUNT);
}

/** "Mostra tutti" only makes sense when there is something hidden. */
export function canExpand(total: number): boolean {
  return total > COLLAPSED_TOPIC_COUNT;
}

/**
 * Words that do not identify a course: articles, prepositions and
 * conjunctions, including the elided forms left once an apostrophe splits a
 * word ("all'Informatica" -> "all", "Informatica").
 */
const STOPWORDS = new Set([
  'a', 'ad', 'ai', 'agli', 'al', 'all', 'alla', 'alle', 'allo', 'con', 'd', 'da', 'dagli', 'dai', 'dal',
  'dall', 'dalla', 'dalle', 'dallo', 'degli', 'dei', 'del', 'dell', 'della', 'delle', 'dello', 'di', 'e',
  'ed', 'fra', 'gli', 'i', 'il', 'in', 'l', 'la', 'le', 'lo', 'negli', 'nei', 'nel', 'nell', 'nella',
  'nelle', 'nello', 'o', 'per', 'su', 'sugli', 'sui', 'sul', 'sull', 'sulla', 'sulle', 'sullo', 'tra',
  'un', 'una', 'uno',
]);

function significantWords(name: string): string[] {
  const words = name.split(/[\s'’]+/).filter(Boolean);
  const significant = words.filter((word) => !STOPWORDS.has(word.toLowerCase()));
  return significant.length > 0 ? significant : words;
}

/**
 * Short chip names for a set of exams. Rule: the first significant word of
 * the name (skipping articles and prepositions), so "Fisica Applicata
 * all'Informatica" -> "Fisica", "Calcolo Numerico" -> "Calcolo". When two
 * names would collapse onto the same label ("Fisica 1", "Fisica 2"), only
 * those get one more word, until they differ (or the name has no more words).
 */
export function shortExamLabels(items: readonly { id: string; name: string }[]): Record<string, string> {
  const words = items.map((item) => significantWords(item.name.trim()));
  const take = items.map(() => 1);
  const labelAt = (index: number) => words[index].slice(0, take[index]).join(' ');

  for (let round = 0; round < 8; round += 1) {
    const groups = new Map<string, number[]>();
    items.forEach((_, index) => {
      const key = labelAt(index).toLowerCase();
      groups.set(key, [...(groups.get(key) ?? []), index]);
    });

    let changed = false;
    for (const members of groups.values()) {
      if (members.length < 2) continue;
      for (const index of members) {
        if (take[index] < words[index].length) {
          take[index] += 1;
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  const result: Record<string, string> = {};
  items.forEach((item, index) => {
    result[item.id] = labelAt(index) || item.name.trim() || 'Esame';
  });
  return result;
}
