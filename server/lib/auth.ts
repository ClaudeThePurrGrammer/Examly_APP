import type { VercelRequest } from '@vercel/node';

import { clientIp, isValidInstallId } from './validation';

/**
 * Optional Supabase authentication for the AI endpoints.
 *
 * Tolerant by design: with no Bearer token the caller is anonymous (identity
 * `install:`/`ip:`, as before) unless AUTH_REQUIRED=1. A token that is
 * present but invalid NEVER falls back to anonymous: that would let a
 * client dodge its own account limits by sending garbage.
 *
 * Uses Supabase's REST endpoints via fetch: no SDK, no new dependency.
 */

export type Plan = 'free' | 'pro';
export type AuthContext = { kind: 'user'; userId: string; plan: Plan } | { kind: 'anon'; identity: string };
export type AuthDenied = {
  kind: 'denied';
  status: 401 | 503;
  body: { error: string; code: 'auth_invalid' | 'auth_required' | 'auth_unavailable' };
};

const TIMEOUT_MS = 5000;
const PLAN_TTL_MS = 60_000;

/** Identity used for rate-limit counters. */
export function identityOf(ctx: AuthContext): string {
  return ctx.kind === 'user' ? `user:${ctx.userId}` : ctx.identity;
}

/** Plan label used for limits: anonymous callers get their own, lower tier. */
export function planOf(ctx: AuthContext): Plan | 'anon' {
  return ctx.kind === 'user' ? ctx.plan : 'anon';
}

function supabaseConfig(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? { url, key } : null;
}

// ponytail: per-instance cache, a plan change can take up to 60 s (more across instances) to show; add a shared cache only if that matters.
const planCache = new Map<string, { plan: Plan; expires: number }>();

/** Test hook: forget cached plans. */
export function clearPlanCache(): void {
  planCache.clear();
}

type SubscriptionRow = { plan?: string; status?: string; current_period_end?: string | null };

export async function getPlanForUser(userId: string): Promise<Plan> {
  const cfg = supabaseConfig();
  if (!cfg) return 'free';

  const cached = planCache.get(userId);
  if (cached && cached.expires > Date.now()) return cached.plan;

  let plan: Plan = 'free';
  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(userId)}&select=plan,status,current_period_end`,
      {
        headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
    );
    if (!res.ok) throw new Error(`subscriptions HTTP ${res.status}`);
    const rows = (await res.json()) as SubscriptionRow[];
    const row = Array.isArray(rows) ? rows[0] : undefined;
    const end = row?.current_period_end ? Date.parse(row.current_period_end) : null;
    const notExpired = end === null || (Number.isFinite(end) && end > Date.now());
    if (row?.plan === 'pro' && (row.status === 'active' || row.status === 'trialing') && notExpired) plan = 'pro';
  } catch (error) {
    // Never log the user id or the row: only the failure kind.
    console.error('[auth] lettura subscriptions fallita:', error instanceof Error ? error.message : 'errore');
    return 'free'; // not cached, so the next request retries
  }

  planCache.set(userId, { plan, expires: Date.now() + PLAN_TTL_MS });
  return plan;
}

function bearerToken(req: VercelRequest): string | null {
  const raw = req.headers.authorization;
  const header = Array.isArray(raw) ? raw[0] : raw;
  const match = header?.match(/^Bearer\s+(\S+)\s*$/i);
  return match ? match[1] : null;
}

function anonymousIdentity(req: VercelRequest): string {
  const body = (req.body ?? {}) as { installId?: unknown };
  return isValidInstallId(body.installId) ? `install:${body.installId}` : `ip:${clientIp(req.headers)}`;
}

const INVALID: AuthDenied = {
  kind: 'denied',
  status: 401,
  body: { error: 'Sessione scaduta o non valida. Accedi di nuovo.', code: 'auth_invalid' },
};

const UNAVAILABLE: AuthDenied = {
  kind: 'denied',
  status: 503,
  body: { error: "Impossibile verificare l'accesso in questo momento. Riprova tra poco.", code: 'auth_unavailable' },
};

export async function requireUser(req: VercelRequest): Promise<AuthContext | AuthDenied> {
  const token = bearerToken(req);

  if (!token) {
    if (process.env.AUTH_REQUIRED === '1') {
      return { kind: 'denied', status: 401, body: { error: 'Accedi per usare questa funzione.', code: 'auth_required' } };
    }
    return { kind: 'anon', identity: anonymousIdentity(req) };
  }

  // A token we cannot verify is neither valid nor anonymous: refuse.
  const cfg = supabaseConfig();
  if (!cfg) return UNAVAILABLE;

  let res: Response;
  try {
    res = await fetch(`${cfg.url}/auth/v1/user`, {
      headers: { apikey: cfg.key, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return UNAVAILABLE;
  }
  if (res.status === 401 || res.status === 403) return INVALID;
  if (!res.ok) return UNAVAILABLE;

  const user = (await res.json().catch(() => null)) as { id?: unknown } | null;
  if (!user || typeof user.id !== 'string' || !user.id) return INVALID;

  return { kind: 'user', userId: user.id, plan: await getPlanForUser(user.id) };
}
