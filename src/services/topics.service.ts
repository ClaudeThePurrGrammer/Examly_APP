import { StorageKeys, readJSON, updateJSON, writeJSON } from '@/services/storage';
import type { Exam, MasteryLevel, Topic } from '@/types';

/**
 * Argomenti per esame.
 *
 * Onboarding does not collect topics yet — that is a later step in the
 * product flow (Calendario → Esami → Argomenti → …). Until a real
 * "Argomenti" screen exists, every exam gets a starter breakdown the moment
 * it is planned against, so the study plan and progress always have real,
 * persisted data to compute from instead of empty arrays.
 */

export async function getTopics(): Promise<Topic[]> {
  return readJSON<Topic[]>(StorageKeys.topics, []);
}

export async function saveTopics(topics: Topic[]): Promise<void> {
  await writeJSON(StorageKeys.topics, topics);
}

let counter = 0;
const nextTopicId = (examId: string) => `argomento-${examId}-${Date.now().toString(36)}-${counter++}`;

const STARTER_TOPIC_TITLES = ['Fondamenti', 'Esercitazioni', 'Approfondimento', 'Ripasso generale'];

function buildStarterTopics(exam: Exam): Topic[] {
  const weight = 1 / STARTER_TOPIC_TITLES.length;
  return STARTER_TOPIC_TITLES.map((title) => ({
    id: nextTopicId(exam.id),
    examId: exam.id,
    title,
    weight,
    mastery: 0,
    notes: '',
  }));
}

export type AddTopicInput = { examId: string; title: string; weight?: number };

/**
 * Adds one student-named topic to an exam, alongside whatever starter
 * breakdown it already has. Weight defaults to the same share the starter
 * topics use, so it doesn't unbalance the plan's priority math by default.
 */
export async function addTopic(input: AddTopicInput): Promise<Topic> {
  const topic: Topic = {
    id: nextTopicId(input.examId),
    examId: input.examId,
    title: input.title.trim(),
    weight: input.weight ?? 1 / STARTER_TOPIC_TITLES.length,
    mastery: 0,
    notes: '',
  };
  await updateJSON<Topic[]>(StorageKeys.topics, [], (topics) => [...topics, topic]);
  return topic;
}

/**
 * Guarantees every exam in `exams` has at least a starter topic breakdown.
 * Topics belonging to an exam that no longer exists are dropped. Persists
 * whatever it had to create or clean up and returns the up-to-date list.
 */
export async function ensureTopicsForExams(exams: Exam[]): Promise<Topic[]> {
  // Queued, because Home and Calendario both call this on focus: run
  // unserialised, two callers each saw "no topics yet", each generated a
  // starter set with different ids, and the second write won — leaving the
  // first caller holding topic ids that no longer exist on disk.
  return updateJSON<Topic[]>(StorageKeys.topics, [], (existing) => {
    const examIds = new Set(exams.map((exam) => exam.id));
    const kept = existing.filter((topic) => examIds.has(topic.examId));

    const missing = exams.filter((exam) => !kept.some((topic) => topic.examId === exam.id));
    if (missing.length === 0 && kept.length === existing.length) return kept;

    return [...kept, ...missing.flatMap(buildStarterTopics)];
  });
}

/**
 * Weakest-first, heaviest-first on ties. The one ordering every "what
 * matters most right now" surface shares — the study plan, the exam detail
 * list — so priority never drifts between screens.
 */
export function sortByPriority(topics: Topic[]): Topic[] {
  return [...topics].sort((a, b) => a.mastery - b.mastery || b.weight - a.weight);
}

export async function updateTopicNotes(topicId: string, notes: string): Promise<void> {
  await updateJSON<Topic[]>(StorageKeys.topics, [], (topics) =>
    topics.map((topic) =>
      topic.id === topicId ? { ...topic, notes, notesUpdatedAt: new Date().toISOString() } : topic,
    ),
  );
}

/**
 * Sets a topic's self-reported mastery directly — the same field the rest
 * of the app already treats as "self-reported" (see the `Topic` type). A
 * finished study session's confidence check-in is exactly that self-report,
 * so it replaces the value rather than blending it with the old one.
 */
export async function setTopicMastery(topicId: string, mastery: MasteryLevel): Promise<void> {
  await updateJSON<Topic[]>(StorageKeys.topics, [], (topics) =>
    topics.map((topic) => (topic.id === topicId ? { ...topic, mastery } : topic)),
  );
}

/**
 * Changes a topic's mastery *as a function of what it already was*, inside
 * the same queued read-modify-write — so a quiz result that blends with the
 * previous value can never be computed from a stale copy. Returns the value
 * written, or null when the topic no longer exists.
 */
export async function applyToTopicMastery(
  topicId: string,
  next: (previous: MasteryLevel) => MasteryLevel,
): Promise<MasteryLevel | null> {
  let written: MasteryLevel | null = null;

  await updateJSON<Topic[]>(StorageKeys.topics, [], (topics) =>
    topics.map((topic) => {
      if (topic.id !== topicId) return topic;
      const mastery = next(topic.mastery);
      written = mastery;
      return { ...topic, mastery };
    }),
  );

  return written;
}
