import type { VercelRequest, VercelResponse } from '@vercel/node';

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
 * Identity: the installId the app sends when it has one, otherwise the
 * caller's IP. Neither is trustworthy on its own — an installId is
 * client-generated and an IP is shared — so this raises the cost of abuse
 * rather than making it impossible. Real authentication is the next step,
 * and is the only thing that actually closes the hole.
 */

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Requests per minute per caller, across all four endpoints. */
export const AI_RATE_LIMIT_PER_MINUTE = envInt('AI_RATE_LIMIT_PER_MINUTE', 10);
/** Requests per day per caller, across all four endpoints. */
export const AI_RATE_LIMIT_PER_DAY = envInt('AI_RATE_LIMIT_PER_DAY', 200);
/** Longest text accepted in any single field of a request body. */
export const AI_MAX_FIELD_LENGTH = envInt('AI_MAX_FIELD_LENGTH', 20_000);

function callerIdentity(req: VercelRequest): string {
  const body = (req.body ?? {}) as { installId?: unknown };
  if (typeof body.installId === 'string' && body.installId.length > 0 && body.installId.length <= 128) {
    return `install:${body.installId}`;
  }

  const forwarded = req.headers['x-forwarded-for'];
  const ip = Array.isArray(forwarded) ? forwarded[0] : (forwarded ?? '').split(',')[0]?.trim();
  return `ip:${ip || 'sconosciuto'}`;
}

/**
 * Returns true when the request may proceed. When it returns false the
 * response has already been sent and the handler must return immediately.
 */
export async function allowAIRequest(req: VercelRequest, res: VercelResponse): Promise<boolean> {
  const result = await checkRateLimit(
    'ai',
    callerIdentity(req),
    AI_RATE_LIMIT_PER_MINUTE,
    AI_RATE_LIMIT_PER_DAY,
  );

  if (result.allowed) return true;

  res.setHeader('Retry-After', String(result.retryAfterSeconds));
  res.status(429).json({
    error:
      result.reason === 'per-minute'
        ? 'Troppe richieste in poco tempo. Riprova tra un minuto.'
        : 'Hai raggiunto il limite di richieste per oggi.',
  });
  return false;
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
