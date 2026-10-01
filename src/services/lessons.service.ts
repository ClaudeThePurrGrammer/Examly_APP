import { StorageKeys, readJSON, updateJSON, writeJSON } from '@/services/storage';
import type { Lesson } from '@/types';

/** Recurring weekly lectures — the calendar's "lezione" event kind. */

export async function getLessons(): Promise<Lesson[]> {
  return readJSON<Lesson[]>(StorageKeys.lessons, []);
}

export async function saveLessons(lessons: Lesson[]): Promise<void> {
  await writeJSON(StorageKeys.lessons, lessons);
}

let counter = 0;
const nextId = () => `lezione-${Date.now().toString(36)}-${counter++}`;

export type LessonInput = Omit<Lesson, 'id'>;

export async function addLesson(input: LessonInput): Promise<Lesson> {
  const lesson: Lesson = { id: nextId(), ...input };
  await updateJSON<Lesson[]>(StorageKeys.lessons, [], (lessons) => [...lessons, lesson]);
  return lesson;
}

export async function updateLesson(id: string, input: LessonInput): Promise<void> {
  await updateJSON<Lesson[]>(StorageKeys.lessons, [], (lessons) =>
    lessons.map((lesson) => (lesson.id === id ? { id, ...input } : lesson)),
  );
}

export async function removeLesson(id: string): Promise<void> {
  await updateJSON<Lesson[]>(StorageKeys.lessons, [], (lessons) =>
    lessons.filter((lesson) => lesson.id !== id),
  );
}
