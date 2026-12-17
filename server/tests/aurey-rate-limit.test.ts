import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { afterEach, before, beforeEach, mock, test } from 'node:test';

import { makeClock } from './helpers';

const env = { ...process.env };
let rl: typeof import('../lib/aurey/rate-limit');
let limits: typeof import('../lib/aurey/limits');
let tick: () => void;
let uid = 0;
const uniq = () => `rl-${process.pid}-${++uid}`;

before(async () => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.VERCEL_ENV;
  process.env.NODE_ENV = 'test';
  rl = await import('../lib/aurey/rate-limit');
  limits = await import('../lib/aurey/limits');
});

beforeEach(() => {
  tick = makeClock((impl) => mock.method(Date, 'now', impl));
});
afterEach(() => mock.restoreAll());

/** Sends `limit` requests (all must pass), then one more (must be blocked by 'daily'). */
async function exhaust(plan: 'anon' | 'free' | 'pro', limit: number) {
  const id = uniq();
  for (let i = 0; i < limit; i++) {
    assert.deepEqual(await rl.checkAureyRateLimit(id, plan), { allowed: true }, `${plan} request ${i + 1}`);
    tick();
  }
  const r = await rl.checkAureyRateLimit(id, plan);
  assert.equal(r.allowed, false);
  if (!r.allowed) {
    assert.equal(r.reason, 'daily');
    assert.ok(r.retryAfterSeconds >= 1 && r.retryAfterSeconds <= 86_400);
  }
}

test('anon daily cap blocks with reason daily (default 10)', async () => {
  if (!process.env.AUREY_ANON_DAILY_LIMIT) assert.equal(limits.ANON_DAILY_MESSAGE_LIMIT, 10);
  await exhaust('anon', limits.ANON_DAILY_MESSAGE_LIMIT);
});

test('free daily cap blocks with reason daily', () => exhaust('free', limits.FREE_DAILY_MESSAGE_LIMIT));
test('pro daily cap blocks with reason daily', () => exhaust('pro', limits.PRO_DAILY_MESSAGE_LIMIT));

test('plans are ordered anon < free < pro', () => {
  assert.ok(limits.ANON_DAILY_MESSAGE_LIMIT < limits.FREE_DAILY_MESSAGE_LIMIT);
  assert.ok(limits.FREE_DAILY_MESSAGE_LIMIT < limits.PRO_DAILY_MESSAGE_LIMIT);
});

test('per-minute cap blocks the request after RATE_LIMIT_PER_MINUTE close ones', async () => {
  const id = uniq();
  for (let i = 0; i < limits.RATE_LIMIT_PER_MINUTE; i++) {
    assert.deepEqual(await rl.checkAureyRateLimit(id, 'pro'), { allowed: true });
  }
  const r = await rl.checkAureyRateLimit(id, 'pro');
  assert.deepEqual(r, { allowed: false, reason: 'per-minute', retryAfterSeconds: 60 });
  if (!process.env.AUREY_RATE_LIMIT_PER_MINUTE) assert.equal(limits.RATE_LIMIT_PER_MINUTE, 8);
});

test('different identities have separate counters', async () => {
  const a = uniq();
  for (let i = 0; i < limits.RATE_LIMIT_PER_MINUTE + 1; i++) await rl.checkAureyRateLimit(a, 'pro');
  assert.deepEqual(await rl.checkAureyRateLimit(uniq(), 'pro'), { allowed: true });
});

test('checkRateLimit uses its own scope and limits', async () => {
  const id = uniq();
  assert.deepEqual(await rl.checkRateLimit('t', id, 2, 100), { allowed: true });
  assert.deepEqual(await rl.checkRateLimit('t', id, 2, 100), { allowed: true });
  const r = await rl.checkRateLimit('t', id, 2, 100);
  assert.equal(r.allowed === false && r.reason, 'per-minute');
  // Another scope for the same identity is untouched.
  assert.deepEqual(await rl.checkRateLimit('t2', id, 2, 100), { allowed: true });
});

test('production without UPSTASH_* fails closed with reason unavailable', () => {
  // The module reads the env at load time and tsx ignores import query strings: use a fresh process.
  const code = `
    const rl = require('./lib/aurey/rate-limit');
    Promise.all([rl.checkAureyRateLimit('p1', 'pro'), rl.checkRateLimit('ai', 'p2', 10, 10)])
      .then((r) => console.log('RESULT' + JSON.stringify(r)));`;
  const childEnv = { ...env, VERCEL_ENV: 'production' } as NodeJS.ProcessEnv;
  delete childEnv.UPSTASH_REDIS_REST_URL;
  delete childEnv.UPSTASH_REDIS_REST_TOKEN;
  const out = execFileSync(process.execPath, ['--import', 'tsx', '-e', code], { env: childEnv, encoding: 'utf8' });
  const line = out.split(/\r?\n/).find((l) => l.startsWith('RESULT')) ?? '';
  const unavailable = { allowed: false, reason: 'unavailable', retryAfterSeconds: 60 };
  assert.deepEqual(JSON.parse(line.slice('RESULT'.length)), [unavailable, unavailable]);
});

test('production with the Marketplace names (KV_REST_API_*) counts as configured', () => {
  const code = `
    const rl = require('./lib/aurey/rate-limit');
    console.log('DURABLE' + rl.usingDurableRateLimit);`;
  const childEnv = {
    ...env,
    VERCEL_ENV: 'production',
    KV_REST_API_URL: 'https://example.upstash.io',
    KV_REST_API_TOKEN: 'token',
  } as NodeJS.ProcessEnv;
  delete childEnv.UPSTASH_REDIS_REST_URL;
  delete childEnv.UPSTASH_REDIS_REST_TOKEN;
  const out = execFileSync(process.execPath, ['--import', 'tsx', '-e', code], { env: childEnv, encoding: 'utf8' });
  assert.match(out, /DURABLEtrue/);
});
