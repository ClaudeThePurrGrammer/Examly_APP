import { StorageKeys, readJSON, updateJSON, writeJSON } from '@/services/storage';
import type { PersonalTask } from '@/types';

/** One-off, student-defined tasks — the calendar's "task" event kind. */

export async function getTasks(): Promise<PersonalTask[]> {
  return readJSON<PersonalTask[]>(StorageKeys.tasks, []);
}

export async function saveTasks(tasks: PersonalTask[]): Promise<void> {
  await writeJSON(StorageKeys.tasks, tasks);
}

let counter = 0;
const nextId = () => `task-${Date.now().toString(36)}-${counter++}`;

export type TaskInput = { title: string; date: PersonalTask['date'] };

export async function addTask(input: TaskInput): Promise<PersonalTask> {
  const task: PersonalTask = { id: nextId(), done: false, ...input };
  await updateJSON<PersonalTask[]>(StorageKeys.tasks, [], (tasks) => [...tasks, task]);
  return task;
}

export async function updateTask(id: string, input: TaskInput): Promise<void> {
  await updateJSON<PersonalTask[]>(StorageKeys.tasks, [], (tasks) =>
    tasks.map((task) => (task.id === id ? { ...task, ...input } : task)),
  );
}

export async function removeTask(id: string): Promise<void> {
  await updateJSON<PersonalTask[]>(StorageKeys.tasks, [], (tasks) =>
    tasks.filter((task) => task.id !== id),
  );
}

export async function setTaskDone(id: string, done: boolean): Promise<void> {
  await updateJSON<PersonalTask[]>(StorageKeys.tasks, [], (tasks) =>
    tasks.map((task) => (task.id === id ? { ...task, done } : task)),
  );
}
