import * as Crypto from 'expo-crypto';

import {
  EMPTY_DATA,
  TABLE_ORDER,
  collectIds,
  fromServerRows,
  isUuid,
  keepIds,
  toServerRows,
  type LocalData,
  type ServerData,
  type TableName,
} from '@/services/data-sync-logic';
import { supabase } from '@/services/supabase';
import { StorageKeys, readJSON, setWriteListener, writeJSON, type StorageKey } from '@/services/storage';

/**
 * Keeps the semester data (courses, exams, topics, deadlines, lessons, reminders, study sessions,
 * quiz results) of the signed-in account on the server as well as on the phone.
 *
 * The phone stays the working copy; the account holds a mirror of it.
 * - Signing in on a phone with nothing (a new phone, or another account's data just wiped) PULLS
 *   the account's data down.
 * - Otherwise the phone's data is the truth and every change is PUSHED up, a moment after it is made.
 * Nothing is uploaded until the sign-in step has finished, so an empty phone can never wipe the
 * account; and if that step could not reach the server, nothing is uploaded for the whole session.
 *
 * Not included: study materials (waiting for file upload), Aurey's conversations, settings.
 */

const DATA_KEYS: readonly StorageKey[] = [
  StorageKeys.courses,
  StorageKeys.exams,
  StorageKeys.topics,
  StorageKeys.deadlines,
  StorageKeys.lessons,
  StorageKeys.tasks,
  StorageKeys.sessions,
  StorageKeys.quizAttempts,
];

let ready = false;
let applying = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let pushing = false;
let again = false;

/** Sign-out or a new sign-in starts from "not ready": no upload until the sign-in step says so. */
export function resetDataSync(): void {
  ready = false;
  if (timer) clearTimeout(timer);
  timer = null;
}

/**
 * Account deletion: stops uploads like `resetDataSync`, but hands back a way to undo it. If the server
 * refuses the deletion the student keeps working, and changes must keep reaching the account.
 */
export function pauseDataSync(): () => void {
  const wasReady = ready;
  resetDataSync();
  return () => {
    // Only re-arm what was armed; a pause during a sign-in step must not skip that step.
    if (!wasReady) return;
    ready = true;
    queuePush();
  };
}

async function readLocalData(): Promise<LocalData> {
  const [courses, exams, topics, deadlines, lessons, tasks, sessions, quizAttempts] = await Promise.all([
    readJSON<LocalData['courses']>(StorageKeys.courses, []),
    readJSON<LocalData['exams']>(StorageKeys.exams, []),
    readJSON<LocalData['topics']>(StorageKeys.topics, []),
    readJSON<LocalData['deadlines']>(StorageKeys.deadlines, []),
    readJSON<LocalData['lessons']>(StorageKeys.lessons, []),
    readJSON<LocalData['tasks']>(StorageKeys.tasks, []),
    readJSON<LocalData['sessions']>(StorageKeys.sessions, []),
    readJSON<LocalData['quizAttempts']>(StorageKeys.quizAttempts, []),
  ]);
  return { courses, exams, topics, deadlines, lessons, tasks, sessions, quizAttempts };
}

const isEmpty = (data: LocalData) => Object.values(data).every((list) => list.length === 0);

/**
 * Local ids ("corso-prog2", or whatever the app generated) become uuids for the database. The uuid is
 * a hash of the account id and the local id: the same row always gets the same uuid, and two accounts
 * can never collide on the same table key. Ids that are already uuids (from a pull) are kept.
 */
async function buildUuidMap(userId: string, ids: string[]): Promise<(id: string) => string> {
  const map = new Map<string, string>();
  await Promise.all(
    ids.map(async (id) => {
      if (isUuid(id)) return void map.set(id, id.toLowerCase());
      const hex = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${userId}:${id}`);
      map.set(
        id,
        `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`,
      );
    }),
  );
  return (id) => map.get(id) ?? id;
}

const PAGE = 1000;

async function fetchAll(table: TableName): Promise<Record<string, unknown>[]> {
  const client = supabase;
  if (!client) throw new Error('no client');
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await client
      .from(table)
      .select('*')
      .order('id')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

async function pushOnce(): Promise<void> {
  const client = supabase;
  if (!client) return;
  const { data: session } = await client.auth.getSession();
  const userId = session.session?.user.id;
  if (!userId) return;
  if (!(await readJSON<boolean>(StorageKeys.onboardingCompleted, false))) return;

  const local = await readLocalData();
  const uuid = await buildUuidMap(userId, collectIds(local));
  const rows = toServerRows(local, userId, uuid);

  // Parents first, so every child finds the row it points at.
  for (const table of TABLE_ORDER) {
    const list = rows[table];
    for (let i = 0; i < list.length; i += 200) {
      const { error } = await client.from(table).upsert(list.slice(i, i + 200), { onConflict: 'id' });
      if (error) throw error;
    }
  }

  // A phone with nothing at all never deletes the account's data: that would be an accident far more
  // often than a wish. (Reset + a new onboarding does replace it, because that writes again.)
  if (isEmpty(local)) return;

  // What the student deleted on the phone goes from the account too.
  const kept = keepIds(local, uuid);
  for (const table of [...TABLE_ORDER].reverse()) {
    const keep = kept[table];
    const remote = await fetchAll(table);
    const gone = remote.map((row) => row.id as string).filter((id) => !keep.has(id));
    for (let i = 0; i < gone.length; i += 100) {
      const { error } = await client
        .from(table)
        .delete()
        .in('id', gone.slice(i, i + 100));
      if (error) throw error;
    }
  }
}

/** Uploads the phone's data. Calls that arrive while one is running are folded into a single re-run. */
export async function pushData(): Promise<void> {
  if (!supabase || !ready) return;
  if (pushing) {
    again = true;
    return;
  }
  pushing = true;
  try {
    do {
      again = false;
      await pushOnce();
    } while (again);
  } catch {
    // Offline or refused: the next change tries again, and the phone keeps working.
  } finally {
    pushing = false;
  }
}

function queuePush(): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void pushData();
  }, 1500);
}

// Any write to one of the synced keys schedules an upload; writes made by a pull itself do not.
setWriteListener((key) => {
  if (applying || !ready) return;
  if (DATA_KEYS.includes(key)) queuePush();
});

async function pullData(): Promise<void> {
  const fetched = await Promise.all(TABLE_ORDER.map((table) => fetchAll(table)));
  const server = Object.fromEntries(TABLE_ORDER.map((table, i) => [table, fetched[i]])) as ServerData;
  const data = fromServerRows(server);
  applying = true;
  try {
    await Promise.all([
      writeJSON(StorageKeys.courses, data.courses),
      writeJSON(StorageKeys.exams, data.exams),
      writeJSON(StorageKeys.topics, data.topics),
      writeJSON(StorageKeys.deadlines, data.deadlines),
      writeJSON(StorageKeys.lessons, data.lessons),
      writeJSON(StorageKeys.tasks, data.tasks),
      writeJSON(StorageKeys.sessions, data.sessions),
      writeJSON(StorageKeys.quizAttempts, data.quizAttempts),
    ]);
  } finally {
    applying = false;
  }
}

/**
 * The data half of signing in. Pulls when the phone has nothing to protect (just wiped, never had an
 * owner but the account has data, or simply empty); otherwise the phone's data goes up. Returns false
 * when the server could not be reached, which leaves uploads switched off for this session.
 */
export async function syncDataOnSignIn(options: { wiped: boolean; hadOwner: boolean }): Promise<boolean> {
  const client = supabase;
  if (!client) return false;
  try {
    // Every table counts: an account with only exams/tasks (no course) must still be seen as having data,
    // or an empty phone would push and then wipe it.
    const counts = await Promise.all(
      TABLE_ORDER.map((table) => client.from(table).select('id', { count: 'exact', head: true })),
    );
    if (counts.some((result) => result.error)) return false;
    const serverHasData = counts.some((result) => (result.count ?? 0) > 0);
    const local = await readLocalData();

    const pull = serverHasData && (options.wiped || !options.hadOwner || isEmpty(local));
    if (pull) {
      await pullData();
      ready = true;
    } else {
      ready = true;
      void pushData();
    }
    return true;
  } catch {
    ready = false;
    return false;
  }
}

export { EMPTY_DATA };
