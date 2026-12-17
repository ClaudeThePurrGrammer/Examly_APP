import {
  ANON_DAILY_MESSAGE_LIMIT,
  FREE_DAILY_MESSAGE_LIMIT,
  PRO_DAILY_MESSAGE_LIMIT,
  RATE_LIMIT_PER_MINUTE,
} from './limits';

/**
 * Per-installId protection, checked before every call to the model. Uses the
 * free Upstash Redis integration (Vercel Marketplace → Upstash for Redis,
 * see server/README.md) when configured, since counters need to be shared
 * across function instances to mean anything. Without it, falls back to an
 * in-memory counter scoped to one warm instance — real but weak protection,
 * documented as temporary: it resets on cold start and isn't shared across
 * concurrent instances, so a determined client can exceed the stated limits
 * until Upstash is added.
 */

export type AureyPlan = 'free' | 'pro' | 'anon';

export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; reason: 'per-minute' | 'daily' | 'unavailable'; retryAfterSeconds: number };

// The Vercel Marketplace integration names these KV_REST_API_URL / KV_REST_API_TOKEN, not UPSTASH_REDIS_REST_*:
// accept both, so an install from the dashboard works without copying secrets by hand.
const UPSTASH_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const hasUpstash = Boolean(UPSTASH_URL && UPSTASH_TOKEN);

/**
 * In production without Upstash the in-memory counters are per-instance and
 * reset on cold start, i.e. effectively no limit: fail closed (503) instead
 * of silently serving unmetered model calls.
 */
const misconfiguredProd = (process.env.VERCEL_ENV ?? process.env.NODE_ENV) === 'production' && !hasUpstash;
if (misconfiguredProd) console.error('[rate-limit] UPSTASH_REDIS_REST_* (o KV_REST_API_*) mancanti in produzione: richieste AI rifiutate (503).');

/** Whether counters are durable/shared (Upstash) or best-effort per-instance (in-memory). Surfaced for metrics only. */
export const usingDurableRateLimit = hasUpstash;

type UpstashPipelineItem = { result?: number | string; error?: string };

async function upstashPipeline(commands: (string | number)[][]): Promise<UpstashPipelineItem[]> {
  const response = await fetch(`${UPSTASH_URL}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${UPSTASH_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commands),
  });

  if (!response.ok) {
    throw new Error(`Upstash REST error ${response.status}`);
  }

  return (await response.json()) as UpstashPipelineItem[];
}

/** Atomically increments `key` and (re)sets its TTL to `windowSeconds`, in one round trip. */
async function incrWithWindowUpstash(key: string, windowSeconds: number): Promise<number> {
  const [incrResult] = await upstashPipeline([
    ['INCR', key],
    ['EXPIRE', key, String(windowSeconds)],
  ]);
  const value = incrResult?.result;
  return typeof value === 'number' ? value : Number(value ?? 0);
}

// --- In-memory fallback ---------------------------------------------------

type MemoryBucket = { count: number; resetAt: number };
const memoryBuckets = new Map<string, MemoryBucket>();
const MAX_MEMORY_BUCKETS = 5000;

function pruneMemoryBucketsIfLarge(): void {
  if (memoryBuckets.size <= MAX_MEMORY_BUCKETS) return;
  const now = Date.now();
  for (const [key, bucket] of memoryBuckets) {
    if (bucket.resetAt <= now) memoryBuckets.delete(key);
  }
}

function incrWithWindowMemory(key: string, windowSeconds: number): number {
  pruneMemoryBucketsIfLarge();
  const now = Date.now();
  const existing = memoryBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return 1;
  }
  existing.count += 1;
  return existing.count;
}

async function incrWithWindow(key: string, windowSeconds: number): Promise<number> {
  if (hasUpstash) {
    try {
      return await incrWithWindowUpstash(key, windowSeconds);
    } catch {
      // A flaky Upstash call shouldn't take the endpoint down — this one
      // request degrades to the in-memory counter instead of failing.
      return incrWithWindowMemory(key, windowSeconds);
    }
  }
  return incrWithWindowMemory(key, windowSeconds);
}

function currentMinuteBucket(): string {
  return Math.floor(Date.now() / 60_000).toString();
}

/** UTC calendar day — daily quotas reset at UTC midnight, not per-user local time. */
function currentDayBucket(): string {
  return new Date().toISOString().slice(0, 10);
}

function secondsUntilNextUtcDay(): number {
  const now = new Date();
  const nextMidnightUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(1, Math.round((nextMidnightUtc - now.getTime()) / 1000));
}

/**
 * Checks and records one request against a per-minute and a per-day limit,
 * for any caller identity. The building block behind both the Aurey limit
 * and the one guarding the other AI endpoints; `scope` keeps the two sets
 * of counters separate.
 */
export async function checkRateLimit(
  scope: string,
  identity: string,
  perMinute: number,
  perDay: number,
): Promise<RateLimitResult> {
  if (misconfiguredProd) return { allowed: false, reason: 'unavailable', retryAfterSeconds: 60 };
  const minuteCount = await incrWithWindow(`${scope}:rl:min:${identity}:${currentMinuteBucket()}`, 70);
  if (minuteCount > perMinute) {
    return { allowed: false, reason: 'per-minute', retryAfterSeconds: 60 };
  }

  const dailyCount = await incrWithWindow(`${scope}:rl:day:${identity}:${currentDayBucket()}`, 26 * 60 * 60);
  if (dailyCount > perDay) {
    return { allowed: false, reason: 'daily', retryAfterSeconds: secondsUntilNextUtcDay() };
  }

  return { allowed: true };
}

/**
 * Checks and records one request against the per-minute and daily-per-plan
 * limits for an identity (`user:<id>`, `install:<id>` or `ip:<ip>`). Call once per request, before calling the model —
 * a request that fails a limit must never reach the model.
 */
export async function checkAureyRateLimit(identity: string, plan: AureyPlan): Promise<RateLimitResult> {
  if (misconfiguredProd) return { allowed: false, reason: 'unavailable', retryAfterSeconds: 60 };
  const minuteCount = await incrWithWindow(`aurey:rl:min:${identity}:${currentMinuteBucket()}`, 70);
  if (minuteCount > RATE_LIMIT_PER_MINUTE) {
    return { allowed: false, reason: 'per-minute', retryAfterSeconds: 60 };
  }

  const dailyLimit =
    plan === 'pro' ? PRO_DAILY_MESSAGE_LIMIT : plan === 'free' ? FREE_DAILY_MESSAGE_LIMIT : ANON_DAILY_MESSAGE_LIMIT;
  const dailyCount = await incrWithWindow(`aurey:rl:day:${identity}:${currentDayBucket()}`, 26 * 60 * 60);
  if (dailyCount > dailyLimit) {
    return { allowed: false, reason: 'daily', retryAfterSeconds: secondsUntilNextUtcDay() };
  }

  return { allowed: true };
}
