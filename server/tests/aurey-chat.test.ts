import assert from 'node:assert/strict';
import { afterEach, before, beforeEach, mock, test } from 'node:test';

import { asRes, fakeReq, fakeRes, json, makeClock } from './helpers';

const realFetch = globalThis.fetch;
const env = { ...process.env };
type Handler = (req: unknown, res: unknown) => Promise<void>;
let chat: Handler;
let limits: typeof import('../lib/aurey/limits');
let tick: () => void;
let geminiCalls = 0;
let uid = 0;
const uniq = () => `chat-${process.pid}-${++uid}-abcd`;

before(async () => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.VERCEL_ENV;
  process.env.NODE_ENV = 'test';
  chat = (await import('../api/aurey/chat')).default as unknown as Handler;
  limits = await import('../lib/aurey/limits');
});

beforeEach(() => {
  geminiCalls = 0;
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.SUPABASE_URL = 'https://x.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key';
  delete process.env.AUTH_REQUIRED;
  tick = makeClock((impl) => mock.method(Date, 'now', impl));
  globalThis.fetch = (async (input: unknown) => {
    const url = String(input);
    if (url.includes('generativelanguage')) {
      geminiCalls++;
      return json(200, { candidates: [{ content: { parts: [{ text: 'ciao' }] } }] });
    }
    return json(401, {}); // Supabase: every token is invalid
  }) as typeof fetch;
});

afterEach(() => {
  mock.restoreAll();
  globalThis.fetch = realFetch;
  process.env = { ...env };
});

const body = (installId: string, extra: Record<string, unknown> = {}) => ({
  installId,
  messages: [{ role: 'user', content: 'ciao' }],
  ...extra,
});

test('invalid token -> 401 JSON before any streaming header or Gemini call', async () => {
  const res = fakeRes();
  await chat(fakeReq({ headers: { authorization: 'Bearer bad' }, body: body(uniq()) }), asRes(res));
  assert.equal(res.statusCode, 401);
  assert.equal((res.body as { code: string }).code, 'auth_invalid');
  assert.equal(res.writeHeadCalls.length, 0);
  assert.equal(res.written.length, 0);
  assert.equal(geminiCalls, 0);
});

test('AUTH_REQUIRED=1 without token -> 401 before streaming', async () => {
  process.env.AUTH_REQUIRED = '1';
  const res = fakeRes();
  await chat(fakeReq({ body: body(uniq()) }), asRes(res));
  assert.equal(res.statusCode, 401);
  assert.equal(res.writeHeadCalls.length, 0);
});

test('429 (streaming default) is plain JSON: no writeHead, no Gemini call', async () => {
  const id = uniq();
  // Exhaust the per-minute window (same clock => same bucket).
  for (let i = 0; i < limits.RATE_LIMIT_PER_MINUTE; i++) {
    await chat(fakeReq({ body: body(id, { stream: false }) }), asRes(fakeRes()));
  }
  const callsBefore = geminiCalls;
  const res = fakeRes();
  await chat(fakeReq({ body: body(id) }), asRes(res)); // stream defaults to true
  assert.equal(res.statusCode, 429);
  assert.equal((res.body as { code: string }).code, 'rate_limited');
  assert.ok(Number(res.headers['Retry-After']) >= 1);
  assert.equal(res.writeHeadCalls.length, 0);
  assert.equal(res.written.length, 0);
  assert.equal(geminiCalls, callsBefore);
});

test('body.plan:"pro" from an anonymous caller does not raise the daily limit', async () => {
  const id = uniq();
  for (let i = 0; i < limits.ANON_DAILY_MESSAGE_LIMIT; i++) {
    const res = fakeRes();
    await chat(fakeReq({ body: body(id, { stream: false, plan: 'pro' }) }), asRes(res));
    assert.equal(res.statusCode, 200, `request ${i + 1}`);
    tick();
  }
  const res = fakeRes();
  await chat(fakeReq({ body: body(id, { stream: false, plan: 'pro' }) }), asRes(res));
  assert.equal(res.statusCode, 429);
  assert.equal((res.body as { code: string }).code, 'daily_quota');
  assert.equal(res.writeHeadCalls.length, 0);
});
