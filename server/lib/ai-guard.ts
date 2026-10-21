import type { VercelRequest, VercelResponse } from '@vercel/node';

import { identityOf, planOf, requireUser, type AuthContext } from './auth';
import { AI_DAILY_LIMIT_ANON, AI_DAILY_LIMIT_FREE, AI_DAILY_LIMIT_PRO, envInt } from './aurey/limits';
import { checkRateLimit } from './aurey/rate-limit';

/**
 * The guard every `/api/ai/*` endpoint runs before it is allowed to call
 * Gemini.
 *
 * These four endpoints (chat, quiz, plan, analyze-material) shipped with no
 * limit of any kind: public POSTs, no key, no counter, no timeout, each one
 * able to build a prompt of thousands of characters and be replayed as
 * often as anyone liked — a free Gemini proxy billed to this project's key.
 * `/api/aurey/chat` already had its own limiter; this is the same idea for
 * the rest.
 *
 * Identity: the Supabase user when a valid Bearer token is sent (see
 * auth.ts), otherwise the installId or the caller's IP. Anonymous identities
 * are not trustworthy on their own (an installId is client-generated, an IP
 * is shared), so they get the lowest daily quota; AUTH_REQUIRED=1 closes the
 * anonymous path entirely.
 */

/** Requests per minute per caller, across all four endpoints. */
export const AI_RATE_LIMIT_PER_MINUTE = envInt('AI_RATE_LIMIT_PER_MINUTE', 10);
/** Longest text accepted in any single field of a request body. */
export const AI_MAX_FIELD_LENGTH = envInt('AI_MAX_FIELD_LENGTH', 20_000);

/**
 * Resolves who is calling. Returns null when a 401/503 has already been sent
 * (bad/expired token, or AUTH_REQUIRED without one): the handler must return.
 * Must run before anything is written to the response (Aurey streams).
 */
export async function authenticate(req: VercelRequest, res: VercelResponse): Promise<AuthContext | null> {
  const auth = await requireUser(req);
  if (auth.kind === 'denied') {
    res.status(auth.status).json(auth.body);
    return null;
  }
  return auth;
}

/**
 * Returns the caller's AuthContext when the request may proceed, or null
 * when the 401/429/503 response has already been sent and the handler must
 * return immediately.
 */
export async function allowAIRequest(req: VercelRequest, res: VercelResponse): Promise<AuthContext | null> {
  const ctx = await authenticate(req, res);
  if (!ctx) return null;

  const plan = planOf(ctx);
  const perDay = plan === 'pro' ? AI_DAILY_LIMIT_PRO : plan === 'free' ? AI_DAILY_LIMIT_FREE : AI_DAILY_LIMIT_ANON;
  const result = await checkRateLimit('ai', identityOf(ctx), AI_RATE_LIMIT_PER_MINUTE, perDay);

  if (result.allowed) return ctx;

  if (result.reason === 'unavailable') {
    res.status(503).json({ error: AI_GENERIC_ERROR });
    return null;
  }

  res.setHeader('Retry-After', String(result.retryAfterSeconds));
  const perMinute = result.reason === 'per-minute';
  res.status(429).json({
    error: perMinute
      ? 'Troppe richieste in poco tempo. Riprova tra un minuto.'
      : 'Hai raggiunto il limite di richieste per oggi.',
    code: perMinute ? 'rate_limited' : 'daily_quota',
  });
  return null;
}

/**
 * Caps one text field. Returns the trimmed text, or null when it is missing
 * or empty — the caller decides whether that is a 400.
 */
export function boundedText(value: unknown, maxLength = AI_MAX_FIELD_LENGTH): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  return trimmed.slice(0, maxLength);
}

/**
 * What the client is allowed to see when something goes wrong. The raw
 * error from the provider can carry the project's own state (model names,
 * quota details, parts of Google's error body) and has no business leaving
 * the server.
 */
export const AI_GENERIC_ERROR = 'Il servizio AI non è disponibile in questo momento. Riprova più tardi.';
