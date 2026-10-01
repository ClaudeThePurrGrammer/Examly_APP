import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Thin JSON layer over AsyncStorage.
 *
 * Every read is defensive: a missing key, corrupted JSON or a value written by
 * an older build must never crash the app — the caller gets the fallback and
 * the app keeps going.
 */

export const StorageKeys = {
  onboardingCompleted: 'examly:onboarding-completed',
  profile: 'examly:profile',
  courses: 'examly:courses',
  exams: 'examly:exams',
  deadlines: 'examly:deadlines',
  preferences: 'examly:preferences',
  themeMode: 'examly:theme-mode',
  topics: 'examly:topics',
  lessons: 'examly:lessons',
  tasks: 'examly:tasks',
  sessions: 'examly:sessions',
  notificationsEnabled: 'examly:notifications-enabled',
  hapticsEnabled: 'examly:haptics-enabled',
  aureyThreads: 'examly:aurey-threads',
  installId: 'examly:install-id',
  aureyDailyUsage: 'examly:aurey-daily-usage',
  aureyMessageFeedback: 'examly:aurey-message-feedback',
  pauseTimerForAurey: 'examly:pause-timer-for-aurey',
  aureyActionLog: 'examly:aurey-action-log',
  /** Which edge the floating bubble was last dragged to — `'left' | 'right'`. */
  aureyBubbleSide: 'examly:aurey-bubble-side',
  /** ISO date the attention dot was last dismissed on, so it can return tomorrow. */
  aureyAttentionDismissedOn: 'examly:aurey-attention-dismissed-on',
  /** Which quiet milestones have been announced, and today's lines — see `features/home/milestones.ts`. */
  homeMilestones: 'examly:home-milestones',
  /** ISO date Home was last opened, so the first open of a day can differ. */
  homeLastOpenedOn: 'examly:home-last-opened-on',
} as const;

export type StorageKey = (typeof StorageKeys)[keyof typeof StorageKeys];

export async function readJSON<T>(key: StorageKey, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function writeJSON<T>(key: StorageKey, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function removeKeys(keys: StorageKey[]): Promise<void> {
  await AsyncStorage.multiRemove(keys);
}

/**
 * One promise chain per key, so that two read-modify-write cycles on the
 * same key can never interleave.
 *
 * Without this, every mutation in the services below is "read the whole
 * array, change it in memory, write the whole array back". Two of them
 * starting a few hundred milliseconds apart both read the *old* array, and
 * the second write silently erases the first one's change — a completed
 * session that disappears, with no error anywhere. Serialising per key
 * costs nothing (writes are already async) and removes the whole class of
 * bug.
 */
const keyQueues = new Map<StorageKey, Promise<unknown>>();

/**
 * Reads the value, applies `update` to it and writes the result back, with
 * the guarantee that no other `updateJSON` on the same key runs in between.
 * Returns what was written.
 *
 * Every mutation of a stored collection goes through here — never
 * `getX()` + `saveX()` from the outside, which is exactly the pattern this
 * replaces.
 */
export async function updateJSON<T>(
  key: StorageKey,
  fallback: T,
  update: (current: T) => T | Promise<T>,
): Promise<T> {
  const previous = keyQueues.get(key) ?? Promise.resolve();

  // A failed write must not block the queue for every later caller.
  const run: Promise<T> = previous.catch(() => undefined).then(async () => {
    const current = await readJSON<T>(key, fallback);
    const next = await update(current);
    await writeJSON(key, next);
    return next;
  });

  keyQueues.set(key, run);
  try {
    return await run;
  } finally {
    // Only the last queued operation clears the chain, or a later caller
    // would lose its predecessor.
    if (keyQueues.get(key) === run) keyQueues.delete(key);
  }
}

/** Keys that describe the device/app, not the student's semester — survive a data reset. */
const DEVICE_LEVEL_KEYS: StorageKey[] = [
  StorageKeys.themeMode,
  StorageKeys.notificationsEnabled,
  StorageKeys.hapticsEnabled,
  StorageKeys.installId,
  // Mirrors the server's per-installId daily count (server/lib/aurey/rate-limit.ts) — same lifecycle as installId itself.
  StorageKeys.aureyDailyUsage,
  StorageKeys.pauseTimerForAurey,
  // Where the student parked Aurey's bubble describes this phone's
  // handedness, not the semester — it survives a data reset.
  StorageKeys.aureyBubbleSide,
];

/**
 * Wipes the student's data. Used by "ricomincia l'onboarding".
 * Device-level preferences such as the theme survive: they describe the
 * phone, not the semester.
 */
export async function clearAll(): Promise<void> {
  await removeKeys(Object.values(StorageKeys).filter((key) => !DEVICE_LEVEL_KEYS.includes(key)));
}
