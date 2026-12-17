/** Shape and sanity rules for what the model returns when it reads a course programme. */

export type SyllabusTopic = {
  title: string;
  /** Study hours to learn it from scratch, 0.5–40. */
  estimatedHours: number;
  /** 1 = introductory … 5 = very advanced. */
  difficulty: 1 | 2 | 3 | 4 | 5;
};

export const MAX_SYLLABUS_TOPICS = 40;

/**
 * The model is asked for JSON, but its output is still arbitrary: titles can be
 * empty or repeated, hours can be 0 or 900. Everything is clamped here, so the
 * app never shows or saves a nonsense plan.
 */
export function normalizeSyllabus(raw: unknown): SyllabusTopic[] {
  const list = Array.isArray(raw) ? raw : Array.isArray((raw as { topics?: unknown })?.topics) ? (raw as { topics: unknown[] }).topics : [];
  const seen = new Set<string>();
  const topics: SyllabusTopic[] = [];
  for (const item of list) {
    const entry = item as { title?: unknown; estimatedHours?: unknown; difficulty?: unknown };
    if (typeof entry?.title !== 'string') continue;
    const title = entry.title.replace(/\s+/g, ' ').trim().slice(0, 120);
    const key = title.toLowerCase();
    if (!title || seen.has(key)) continue;
    seen.add(key);
    const hours = typeof entry.estimatedHours === 'number' && Number.isFinite(entry.estimatedHours) ? entry.estimatedHours : 3;
    const difficulty = typeof entry.difficulty === 'number' && Number.isFinite(entry.difficulty) ? entry.difficulty : 3;
    topics.push({
      title,
      estimatedHours: Math.round(Math.min(40, Math.max(0.5, hours)) * 2) / 2,
      difficulty: Math.min(5, Math.max(1, Math.round(difficulty))) as SyllabusTopic['difficulty'],
    });
    if (topics.length >= MAX_SYLLABUS_TOPICS) break;
  }
  return topics;
}
