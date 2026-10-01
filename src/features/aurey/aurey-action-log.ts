import type { AureyActionExecutionResult, AureyActionType } from '@/features/aurey/aurey-actions';
import { rescheduleSession } from '@/services/sessions.service';
import { removeTask } from '@/services/tasks.service';
import { StorageKeys, readJSON, writeJSON } from '@/services/storage';

/**
 * Every action Examly actually performed on Aurey's behalf (item 4) — a
 * plain local log, not a general activity feed. `undo` only exists on
 * entries where reversing them is itself a non-destructive write (moving a
 * session back, deleting only the reminder Aurey herself just created —
 * never a new deletion capability exposed *to* Aurey, see
 * aurey-actions.ts). Most entries have no `undo` at all: "quando possibile"
 * is the operative phrase here, not every action.
 */
export type AureyActionLogEntry = {
  id: string;
  type: AureyActionType;
  summary: string;
  /** ISO-8601 timestamp. */
  performedAt: string;
  undo?: { kind: 'move_session'; sessionId: string; fromDate: string } | { kind: 'create_reminder'; taskId: string };
  undone: boolean;
};

let counter = 0;
function nextLogId(): string {
  return `aurey-log-${Date.now().toString(36)}-${counter++}`;
}

// --- Change notification -----------------------------------------------
//
// A minimal pub-sub so the "Annulla ultima azione" affordance (in
// AureyChatView) can react right after an AureyActionCard confirms or
// undoes an action, without the two components knowing about each other.

const listeners = new Set<() => void>();

export function subscribeToAureyActionLog(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notifyAureyActionLogChanged(): void {
  listeners.forEach((listener) => listener());
}

async function readLog(): Promise<AureyActionLogEntry[]> {
  return readJSON<AureyActionLogEntry[]>(StorageKeys.aureyActionLog, []);
}

async function writeLog(entries: AureyActionLogEntry[]): Promise<void> {
  await writeJSON(StorageKeys.aureyActionLog, entries);
}

export async function getAureyActionLog(): Promise<AureyActionLogEntry[]> {
  const entries = await readLog();
  return [...entries].sort((a, b) => b.performedAt.localeCompare(a.performedAt));
}

/** Records one just-performed action. Called right after `executeAureyAction` succeeds. */
export async function logAureyAction(
  type: AureyActionType,
  result: AureyActionExecutionResult,
): Promise<AureyActionLogEntry> {
  const entry: AureyActionLogEntry = {
    id: nextLogId(),
    type,
    summary: result.summary,
    performedAt: new Date().toISOString(),
    undo: result.undo,
    undone: false,
  };
  const entries = await readLog();
  await writeLog([...entries, entry]);
  notifyAureyActionLogChanged();
  return entry;
}

/** The most recent action that can still be undone, or `null`. */
export async function getLastUndoableAction(): Promise<AureyActionLogEntry | null> {
  const entries = await getAureyActionLog();
  return entries.find((entry) => entry.undo && !entry.undone) ?? null;
}

/** Reverses one logged action via the same real services the rest of the app uses, then marks it undone. */
export async function undoAureyAction(entryId: string): Promise<void> {
  const entries = await readLog();
  const entry = entries.find((candidate) => candidate.id === entryId);
  if (!entry || !entry.undo || entry.undone) return;

  if (entry.undo.kind === 'move_session') {
    await rescheduleSession(entry.undo.sessionId, entry.undo.fromDate);
  } else if (entry.undo.kind === 'create_reminder') {
    await removeTask(entry.undo.taskId);
  }

  await writeLog(entries.map((candidate) => (candidate.id === entryId ? { ...candidate, undone: true } : candidate)));
  notifyAureyActionLogChanged();
}
