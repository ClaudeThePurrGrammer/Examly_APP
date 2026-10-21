/**
 * Pure request-validation helpers shared by the API handlers. Kept free of
 * any framework import so they can be tested with plain `node:assert`.
 */

const INSTALL_ID_RE = /^[\w-]{8,128}$/;

export function isValidInstallId(value: unknown): value is string {
  return typeof value === 'string' && INSTALL_ID_RE.test(value);
}

/** Finite number clamped to [min, max]; null for NaN/Infinity/non-numbers so callers can reject with a 400. */
export function clampNum(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.min(max, Math.max(min, value));
}

/**
 * Keeps only well-formed chat turns. The body is arbitrary JSON: without
 * this, `null` or `{content: 5}` entries crash the handler (500) or get
 * interpolated into the prompt as "undefined".
 */
export function filterChatMessages(raw: unknown): { role: 'user' | 'assistant'; content: string }[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (m): m is { role: 'user' | 'assistant'; content: string } =>
      typeof m?.content === 'string' && (m?.role === 'user' || m?.role === 'assistant'),
  );
}

/** YYYY-MM-DD that is also a real calendar day (rejects 2026-02-31, which Date.parse alone would roll over). */
export function isRealISODate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().startsWith(value);
}

/** Server-trusted caller IP: x-real-ip is set by the platform, x-forwarded-for's first hop is client-controllable. */
export function clientIp(headers: Record<string, string | string[] | undefined>): string {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.split(',')[0]?.trim();
  return first(headers['x-real-ip']) || first(headers['x-forwarded-for']) || 'sconosciuto';
}
