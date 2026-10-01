import { StorageKeys, readJSON, writeJSON } from '@/services/storage';
import { toISODate } from '@/utils/date';

/**
 * Mirrors the server's Free daily default (`server/lib/aurey/limits.ts`,
 * `AUREY_FREE_DAILY_LIMIT`) so the composer can show a "messaggi rimasti
 * oggi" counter without a round trip. Display-only: the real limit is
 * enforced server-side per installId, and if the two ever drift the
 * server's `429` response is still what actually stops a message — this
 * counter can be briefly wrong, never unsafe.
 */
export const FREE_DAILY_MESSAGE_LIMIT = 30;

type UsageRecord = { date: string; count: number };

async function readUsage(): Promise<UsageRecord> {
  return readJSON<UsageRecord>(StorageKeys.aureyDailyUsage, { date: toISODate(new Date()), count: 0 });
}

/** Call once per user message actually sent — see `aurey-service.ts`. */
export async function recordAureyMessageSent(): Promise<void> {
  const today = toISODate(new Date());
  const usage = await readUsage();
  const next: UsageRecord = usage.date === today ? { date: today, count: usage.count + 1 } : { date: today, count: 1 };
  await writeJSON(StorageKeys.aureyDailyUsage, next);
}

/** How many of today's Free messages are left, floored at 0. */
export async function getRemainingFreeMessagesToday(): Promise<number> {
  const today = toISODate(new Date());
  const usage = await readUsage();
  const usedToday = usage.date === today ? usage.count : 0;
  return Math.max(0, FREE_DAILY_MESSAGE_LIMIT - usedToday);
}
