import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import type { VercelRequest } from '@vercel/node';

import { clearPlanCache, getPlanForUser, requireUser } from '../lib/auth';

const realFetch = globalThis.fetch;
const env = { ...process.env };
let calls: string[] = [];

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const future = () => new Date(Date.now() + 86_400_000).toISOString();
const past = () => new Date(Date.now() - 86_400_000).toISOString();

/** Mocks Supabase: `user` answers /auth/v1/user, `subs` answers /rest/v1/subscriptions. */
function mockSupabase(user: () => Response, subs: () => Response) {
  globalThis.fetch = (async (input: unknown) => {
    const url = String(input);
    calls.push(url);
    return url.includes('/auth/v1/user') ? user() : subs();
  }) as typeof fetch;
}

const req = (headers: Record<string, string> = {}, body: unknown = {}) =>
  ({ headers: { 'x-real-ip': '1.2.3.4', ...headers }, body }) as unknown as VercelRequest;

beforeEach(() => {
  calls = [];
  clearPlanCache();
  process.env.SUPABASE_URL = 'https://x.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key';
  delete process.env.AUTH_REQUIRED;
});

afterEach(() => {
  globalThis.fetch = realFetch;
  process.env = { ...env };
});

test('valid token + active pro row -> user pro', async () => {
  mockSupabase(
    () => json(200, { id: 'u1' }),
    () => json(200, [{ plan: 'pro', status: 'active', current_period_end: future() }]),
  );
  const ctx = await requireUser(req({ authorization: 'Bearer tok' }));
  assert.deepEqual(ctx, { kind: 'user', userId: 'u1', plan: 'pro' });
});

test('expired/invalid token -> 401 auth_invalid, never anonymous', async () => {
  mockSupabase(() => json(401, { msg: 'expired' }), () => json(200, []));
  const ctx = await requireUser(req({ authorization: 'Bearer old' }, { installId: 'abcd-1234-xyz' }));
  assert.equal(ctx.kind, 'denied');
  if (ctx.kind === 'denied') {
    assert.equal(ctx.status, 401);
    assert.equal(ctx.body.code, 'auth_invalid');
  }
});

test('no token is tolerated as anonymous (install, then ip)', async () => {
  const a = await requireUser(req({}, { installId: 'abcd-1234-xyz' }));
  assert.deepEqual(a, { kind: 'anon', identity: 'install:abcd-1234-xyz' });
  const b = await requireUser(req());
  assert.deepEqual(b, { kind: 'anon', identity: 'ip:1.2.3.4' });
  assert.equal(calls.length, 0);
});

test('no token with AUTH_REQUIRED=1 -> 401 auth_required', async () => {
  process.env.AUTH_REQUIRED = '1';
  const ctx = await requireUser(req());
  assert.equal(ctx.kind, 'denied');
  if (ctx.kind === 'denied') {
    assert.equal(ctx.status, 401);
    assert.equal(ctx.body.code, 'auth_required');
  }
});

test('DB error -> free', async () => {
  mockSupabase(() => json(200, { id: 'u2' }), () => json(500, { message: 'boom' }));
  const ctx = await requireUser(req({ authorization: 'Bearer tok' }));
  assert.deepEqual(ctx, { kind: 'user', userId: 'u2', plan: 'free' });
});

test('network failure on subscriptions -> free', async () => {
  globalThis.fetch = (async () => {
    throw new Error('network');
  }) as typeof fetch;
  assert.equal(await getPlanForUser('u3'), 'free');
});

test('expired row, wrong status or missing row -> free', async () => {
  const rows: unknown[][] = [
    [{ plan: 'pro', status: 'active', current_period_end: past() }],
    [{ plan: 'pro', status: 'canceled', current_period_end: future() }],
    [{ plan: 'free', status: 'active', current_period_end: null }],
    [],
  ];
  for (const [i, r] of rows.entries()) {
    mockSupabase(() => json(200, { id: 'x' }), () => json(200, r));
    assert.equal(await getPlanForUser(`row${i}`), 'free');
  }
});

test('trialing with null period end -> pro, and the answer is cached', async () => {
  mockSupabase(() => json(200, { id: 'x' }), () => json(200, [{ plan: 'pro', status: 'trialing', current_period_end: null }]));
  assert.equal(await getPlanForUser('c1'), 'pro');
  assert.equal(await getPlanForUser('c1'), 'pro');
  assert.equal(calls.length, 1);
});

test('SUPABASE_* unset -> everyone free, no fetch, no crash', async () => {
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  mockSupabase(() => json(200, {}), () => json(200, []));
  assert.equal(await getPlanForUser('u'), 'free');
  assert.equal(calls.length, 0);
});
