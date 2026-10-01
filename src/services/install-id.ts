import { StorageKeys, readJSON, writeJSON } from '@/services/storage';

function randomId(): string {
  const a = Math.random().toString(36).slice(2);
  const b = Math.random().toString(36).slice(2);
  return `${Date.now().toString(36)}-${a}${b}`;
}

let cached: string | null = null;

/**
 * A per-device, anonymous identifier used only so the Aurey backend can
 * rate-limit fairly (server/lib/aurey/rate-limit.ts) — never a login,
 * never tied to who the student is. Created once, persisted as a
 * device-level key (survives "cancella i dati e ricomincia": it describes
 * the phone, not the semester, and resetting it from inside the app would
 * defeat its only purpose).
 */
export async function getInstallId(): Promise<string> {
  if (cached) return cached;

  const existing = await readJSON<string | null>(StorageKeys.installId, null);
  if (existing) {
    cached = existing;
    return existing;
  }

  const created = randomId();
  await writeJSON(StorageKeys.installId, created);
  cached = created;
  return created;
}
