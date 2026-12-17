/**
 * Every number that controls how much a request to Aurey can cost — in one
 * place, all overridable via env vars without touching code. See
 * server/README.md § "Limiti e costi" for how each one was chosen.
 */

export function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Max characters accepted for a single message — protects both cost and the model's own input limits. */
export const MAX_MESSAGE_LENGTH = envInt('AUREY_MAX_MESSAGE_LENGTH', 4000);

/** Most messages kept from the thread history sent to the model — older turns are dropped, not summarized. */
export const MAX_HISTORY_MESSAGES = envInt('AUREY_MAX_HISTORY_MESSAGES', 12);

/** Requests per minute, per installId — a human chatting can't realistically exceed this; a retry loop can. */
export const RATE_LIMIT_PER_MINUTE = envInt('AUREY_RATE_LIMIT_PER_MINUTE', 8);

/** Messages per day with no account (installId / IP identity). */
export const ANON_DAILY_MESSAGE_LIMIT = envInt('AUREY_ANON_DAILY_LIMIT', 10);

/** Messages per day for a signed-in student on the Free plan. */
export const FREE_DAILY_MESSAGE_LIMIT = envInt('AUREY_FREE_DAILY_LIMIT', 30);

/** Messages per day for a Pro student. Must match PRO_MESSAGES_PER_DAY in src/features/paywall/plans.ts. */
export const PRO_DAILY_MESSAGE_LIMIT = envInt('AUREY_PRO_DAILY_LIMIT', 100);

/** Daily requests across quiz/plan/chat/analyze-material, by caller kind. */
export const AI_DAILY_LIMIT_ANON = envInt('AI_DAILY_LIMIT_ANON', 20);
export const AI_DAILY_LIMIT_FREE = envInt('AI_DAILY_LIMIT_FREE', 200);
export const AI_DAILY_LIMIT_PRO = envInt('AI_DAILY_LIMIT_PRO', 200);

/**
 * How long the model gets to answer before Aurey's request is given up on. Free models are often slower
 * than the old Gemini default of 30 s; must stay under the function's maxDuration in vercel.json.
 */
export const AI_TIMEOUT_MS = envInt('AUREY_AI_TIMEOUT_MS', 45_000);
