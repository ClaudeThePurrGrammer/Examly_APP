import type { AureyMessage, AureyThread, AureyThreadScope } from '@/features/aurey/aurey.types';
import { scopeKey } from '@/features/aurey/aurey-routing';
import { StorageKeys, readJSON, writeJSON } from '@/services/storage';

/** Keeps a thread's own storage small and each history sent to the model short. */
const MAX_MESSAGES_PER_THREAD = 50;

let counter = 0;
export function nextAureyId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${counter++}`;
}

type ThreadsByScope = Record<string, AureyThread>;

async function readThreads(): Promise<ThreadsByScope> {
  return readJSON<ThreadsByScope>(StorageKeys.aureyThreads, {});
}

async function writeThreads(threads: ThreadsByScope): Promise<void> {
  await writeJSON(StorageKeys.aureyThreads, threads);
}

/** Every stored thread, in one read — the topic screen filters its sessions' ones. */
export async function listThreads(): Promise<AureyThread[]> {
  return Object.values(await readThreads());
}

/** The thread for a scope, or a fresh empty one — never `null`, so callers always have something to append to. */
export async function getThread(scope: AureyThreadScope): Promise<AureyThread> {
  const threads = await readThreads();
  const key = scopeKey(scope);
  return (
    threads[key] ?? {
      id: key,
      scope,
      messages: [],
      updatedAt: new Date().toISOString(),
    }
  );
}

/** Persists a thread, trimming it to the last `MAX_MESSAGES_PER_THREAD` messages. */
export async function saveThread(thread: AureyThread): Promise<AureyThread> {
  const threads = await readThreads();
  const trimmed: AureyThread = {
    ...thread,
    messages: thread.messages.slice(-MAX_MESSAGES_PER_THREAD),
    updatedAt: new Date().toISOString(),
  };
  threads[scopeKey(thread.scope)] = trimmed;
  await writeThreads(threads);
  return trimmed;
}

/** Appends one message to a thread's stored history and returns the updated thread. */
export async function appendMessage(scope: AureyThreadScope, message: AureyMessage): Promise<AureyThread> {
  const thread = await getThread(scope);
  return saveThread({ ...thread, messages: [...thread.messages, message] });
}

/** Replaces one message in place (e.g. a streaming draft settling into its final text/status). */
export async function replaceMessage(
  scope: AureyThreadScope,
  messageId: string,
  next: AureyMessage,
): Promise<AureyThread> {
  const thread = await getThread(scope);
  return saveThread({
    ...thread,
    messages: thread.messages.map((message) => (message.id === messageId ? next : message)),
  });
}

/** "Cancella conversazioni" — wipes every Aurey thread on this device. */
export async function clearAureyThreads(): Promise<void> {
  await writeThreads({});
}
