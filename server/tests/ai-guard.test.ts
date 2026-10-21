import assert from 'node:assert/strict';
import { afterEach, before, beforeEach, mock, test } from 'node:test';

import { asRes, fakeReq, fakeRes, json, makeClock } from './helpers';

const realFetch = globalThis.fetch;
const env = { ...process.env };
let guard: typeof import('../lib/ai-guard');
let limits: typeof import('../lib/aurey/limits');
let auth: typeof import('../lib/auth');
let tick: () => void;
let uid = 0;
const uniq = () => `guard-${process.pid}-${++uid}-abcd`;

before(async () => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.VERCEL_ENV;
  process.env.NODE_ENV = 'test';
  guard = await import('../lib/ai-guard');
  limits = await import('../lib/aurey/limits');
  auth = await import('../lib/auth');
});

beforeEach(() => {
  auth.clearPlanCache();
  process.env.SUPABASE_URL = 'https://x.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key';
  delete process.env.AUTH_REQUIRED;
  tick = makeClock((impl) => mock.method(Date, 'now', impl));
});

afterEach(() => {
  mock.restoreAll();
  globalThis.fetch = realFetch;
  process.env = { ...env };
});

const anonReq = (installId: string) => fakeReq({ body: { installId } });

test('anon within the limit passes; the first request over the daily anon cap gets 429 daily_quota', async () => {
  const id = uniq();
  for (let i = 0; i < limits.AI_DAILY_LIMIT_ANON; i++) {
    const res = fakeRes();
    const ctx = await guard.allowAIRequest(anonReq(id), asRes(res));
    assert.deepEqual(ctx, { kind: 'anon', identity: `install:${id}` }, `request ${i + 1}`);
    assert.equal(res.statusCode, 0);
    tick();
  }
  const res = fakeRes();
  assert.equal(await guard.allowAIRequest(anonReq(id), asRes(res)), null);
  assert.equal(res.statusCode, 429);
  assert.equal((res.body as { code: string }).code, 'daily_quota');
  assert.ok(Number(res.headers['Retry-After']) >= 1);
});

test('rapid anon requests hit 429 rate_limited after the per-minute cap', async () => {
  const id = uniq();
  for (let i = 0; i < guard.AI_RATE_LIMIT_PER_MINUTE; i++) {
    assert.ok(await guard.allowAIRequest(anonReq(id), asRes(fakeRes())));
  }
  const res = fakeRes();
  assert.equal(await guard.allowAIRequest(anonReq(id), asRes(res)), null);
  assert.equal(res.statusCode, 429);
  assert.equal((res.body as { code: string }).code, 'rate_limited');
});

test('authenticated pro user uses the pro cap, not the anon one', async () => {
  const userId = uniq();
  globalThis.fetch = (async (input: unknown) =>
    String(input).includes('/auth/v1/user')
      ? json(200, { id: userId })
      : json(200, [{ plan: 'pro', status: 'active', current_period_end: null }])) as typeof fetch;
  // Strictly more than the anon cap: would be blocked if the pro plan were ignored.
  const n = limits.AI_DAILY_LIMIT_ANON + 1;
  assert.ok(n <= limits.AI_DAILY_LIMIT_PRO);
  for (let i = 0; i < n; i++) {
    const res = fakeRes();
    const ctx = await guard.allowAIRequest(fakeReq({ headers: { authorization: 'Bearer tok' } }), asRes(res));
    assert.deepEqual(ctx, { kind: 'user', userId, plan: 'pro' }, `request ${i + 1}`);
    tick();
  }
});

test('invalid token -> 401 auth_invalid and no quota consumed', async () => {
  const id = uniq();
  globalThis.fetch = (async () => json(401, { msg: 'expired' })) as typeof fetch;
  const res = fakeRes();
  const bad = fakeReq({ headers: { authorization: 'Bearer old' }, body: { installId: id } });
  assert.equal(await guard.allowAIRequest(bad, asRes(res)), null);
  assert.equal(res.statusCode, 401);
  assert.equal((res.body as { code: string }).code, 'auth_invalid');

  // The same install still has its whole daily quota.
  globalThis.fetch = realFetch;
  for (let i = 0; i < limits.AI_DAILY_LIMIT_ANON; i++) {
    assert.ok(await guard.allowAIRequest(anonReq(id), asRes(fakeRes())), `request ${i + 1}`);
    tick();
  }
});

test('AUTH_REQUIRED=1 without token -> 401 auth_required', async () => {
  process.env.AUTH_REQUIRED = '1';
  const res = fakeRes();
  assert.equal(await guard.allowAIRequest(anonReq(uniq()), asRes(res)), null);
  assert.equal(res.statusCode, 401);
  assert.equal((res.body as { code: string }).code, 'auth_required');
});

test('authenticate() answers 401 itself and returns null', async () => {
  process.env.AUTH_REQUIRED = '1';
  const res = fakeRes();
  assert.equal(await guard.authenticate(anonReq(uniq()), asRes(res)), null);
  assert.equal(res.statusCode, 401);
});
