import type { VercelRequest, VercelResponse } from '@vercel/node';

import { identityOf, planOf, requireUser, type AuthContext } from './auth';
import { AI_DAILY_LIMIT_ANON, AI_DAILY_LIMIT_FREE, AI_DAILY_LIMIT_PRO, envInt } from './aurey/limits';
import { checkRateLimit } from './aurey/rate-limit';
import { AIError, type AIErrorCode } from './openrouter';

/**
 * The guard every `/api/ai/*` endpoint runs before it is allowed to call
 * the model (OpenRouter, see openrouter.ts).
 *
 * These four endpoints (chat, quiz, plan, analyze-material) shipped with no
 * limit of any kind: public POSTs, no key, no counter, no timeout, each one
 * able to build a prompt of thousands of characters and be replayed as
 * often as anyone liked — a free AI proxy billed to this project's key.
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

// --- The student's own OpenRouter key ------------------------------------------------------------

/**
 * Header the app sends the student's own OpenRouter key in (Node lowercases header names). The key is
 * read here and handed to openrouter.ts for the one request: never stored, never logged.
 */
export const OPENROUTER_KEY_HEADER = 'x-openrouter-key';
const OPENROUTER_KEY_PATTERN = /^sk-or-[A-Za-z0-9_-]{16,200}$/;

export function openRouterKeyOf(req: VercelRequest): string | null {
  const raw = req.headers?.[OPENROUTER_KEY_HEADER];
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  return value && OPENROUTER_KEY_PATTERN.test(value) ? value : null;
}

const KEY_MISSING = {
  error: "Collega il tuo account OpenRouter per usare l'AI: Impostazioni → AI gratuita.",
  code: 'openrouter_key_missing',
};

/**
 * The student's OpenRouter key, or null when a 401 {code:'openrouter_key_missing'} has already been sent.
 * Runs before the rate limit, so a request that cannot reach the model does not spend the quota.
 */
export function requireOpenRouterKey(req: VercelRequest, res: VercelResponse): string | null {
  const key = openRouterKeyOf(req);
  if (!key) res.status(401).json(KEY_MISSING);
  return key;
}

/** What the student reads for each OpenRouter failure, with the HTTP status and a stable code. */
export const AI_ERROR_RESPONSES: Record<AIErrorCode, { status: number; error: string; code: string }> = {
  key_invalid: {
    status: 401,
    error: "La chiave OpenRouter non funziona più (forse è stata revocata): ricollega l'account in Impostazioni → AI gratuita.",
    code: 'openrouter_key_invalid',
  },
  no_credit: {
    status: 402,
    error: 'OpenRouter ha bloccato la richiesta per il credito del tuo account: controlla il saldo su openrouter.ai.',
    code: 'openrouter_no_credit',
  },
  daily_limit: {
    status: 429,
    error: 'Hai usato tutte le richieste gratuite di oggi del tuo account OpenRouter: riprova domani.',
    code: 'openrouter_daily_limit',
  },
  rate_limited: {
    status: 429,
    error: 'Troppe richieste in un minuto: aspetta un momento e riprova.',
    code: 'rate_limited',
  },
  busy: {
    status: 503,
    error: 'I modelli gratuiti sono molto richiesti in questo momento: riprova tra poco.',
    code: 'ai_busy',
  },
  privacy: {
    status: 409,
    error: 'Nessun modello gratuito è compatibile con le impostazioni privacy del tuo account OpenRouter.',
    code: 'openrouter_privacy',
  },
  blocked: { status: 403, error: 'OpenRouter ha rifiutato questa richiesta.', code: 'ai_blocked' },
  timeout: { status: 504, error: 'Il modello non ha risposto in tempo. Riprova.', code: 'ai_timeout' },
  bad_request: { status: 502, error: AI_GENERIC_ERROR, code: 'ai_unavailable' },
  empty: { status: 502, error: 'Il modello non ha dato una risposta valida. Riprova.', code: 'ai_empty' },
  unavailable: { status: 502, error: AI_GENERIC_ERROR, code: 'ai_unavailable' },
};

/** The student-facing body for any error thrown while calling the model. */
export function aiErrorResponse(error: unknown): { status: number; error: string; code: string } {
  return error instanceof AIError ? AI_ERROR_RESPONSES[error.code] : AI_ERROR_RESPONSES.unavailable;
}

/**
 * Logs the failure (OpenRouter's own words stay in the server log, the key is never in them) and answers
 * with the student-facing message.
 */
export function sendAIError(res: VercelResponse, error: unknown, label: string): void {
  console.error(`[ai] ${label}`, error instanceof AIError ? `${error.code}: ${error.message}` : error);
  const { status, error: message, code } = aiErrorResponse(error);
  res.status(status).json({ error: message, code });
}
