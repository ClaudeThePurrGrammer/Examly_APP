import assert from 'node:assert/strict';
import { afterEach, before, beforeEach, mock, test } from 'node:test';

import { asRes, fakeReq, fakeRes, json, makeClock, openRouterReply, sse } from './helpers';

const realFetch = globalThis.fetch;
const env = { ...process.env };
type Handler = (req: unknown, res: unknown) => Promise<void>;
let chat: Handler;
let limits: typeof import('../lib/aurey/limits');
let tick: () => void;
let modelCalls = 0;
let uid = 0;
const uniq = () => `chat-${process.pid}-${++uid}-abcd`;

before(async () => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.VERCEL_ENV;
  delete process.env.OPENROUTER_FREE_MODELS;
  process.env.NODE_ENV = 'test';
  chat = (await import('../api/aurey/chat')).default as unknown as Handler;
  limits = await import('../lib/aurey/limits');
});

beforeEach(() => {
  modelCalls = 0;
  process.env.SUPABASE_URL = 'https://x.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key';
  delete process.env.AUTH_REQUIRED;
  tick = makeClock((impl) => mock.method(Date, 'now', impl));
  globalThis.fetch = (async (input: unknown) => {
    const url = String(input);
    if (url.includes('openrouter.ai')) {
      modelCalls++;
      return openRouterReply('ciao');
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

test('invalid token -> 401 JSON before any streaming header or model call', async () => {
  const res = fakeRes();
  await chat(fakeReq({ headers: { authorization: 'Bearer bad' }, body: body(uniq()) }), asRes(res));
  assert.equal(res.statusCode, 401);
  assert.equal((res.body as { code: string }).code, 'auth_invalid');
  assert.equal(res.writeHeadCalls.length, 0);
  assert.equal(res.written.length, 0);
  assert.equal(modelCalls, 0);
});

test('AUTH_REQUIRED=1 without token -> 401 before streaming', async () => {
  process.env.AUTH_REQUIRED = '1';
  const res = fakeRes();
  await chat(fakeReq({ body: body(uniq()) }), asRes(res));
  assert.equal(res.statusCode, 401);
  assert.equal(res.writeHeadCalls.length, 0);
});

test('429 (streaming default) is plain JSON: no writeHead, no model call', async () => {
  const id = uniq();
  // Exhaust the per-minute window (same clock => same bucket).
  for (let i = 0; i < limits.RATE_LIMIT_PER_MINUTE; i++) {
    await chat(fakeReq({ body: body(id, { stream: false }) }), asRes(fakeRes()));
  }
  const callsBefore = modelCalls;
  const res = fakeRes();
  await chat(fakeReq({ body: body(id) }), asRes(res)); // stream defaults to true
  assert.equal(res.statusCode, 429);
  assert.equal((res.body as { code: string }).code, 'rate_limited');
  assert.ok(Number(res.headers['Retry-After']) >= 1);
  assert.equal(res.writeHeadCalls.length, 0);
  assert.equal(res.written.length, 0);
  assert.equal(modelCalls, callsBefore);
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

test('no OpenRouter key -> 401 JSON before any streaming header or model call', async () => {
  const res = fakeRes();
  await chat(fakeReq({ headers: { 'x-openrouter-key': '' }, body: body(uniq()) }), asRes(res));
  assert.equal(res.statusCode, 401);
  assert.equal((res.body as { code: string }).code, 'openrouter_key_missing');
  assert.equal(res.writeHeadCalls.length, 0);
  assert.equal(modelCalls, 0);
});

const frames = (written: string[]) => written.map((chunk) => JSON.parse(chunk.replace(/^data: /, '').trim()));

test('streams OpenRouter deltas as tokens and forwards the action the model proposed', async () => {
  globalThis.fetch = (async (input: unknown) => {
    if (!String(input).includes('openrouter.ai')) return json(401, {});
    modelCalls++;
    return sse([
      ': OPENROUTER PROCESSING',
      'data: {"choices":[{"delta":{"content":"Ci"}}]}',
      'data: {"choices":[{"delta":{"content":"ao"}}]}',
      'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"name":"propose_add_exam","arguments":"{\\"examName\\":\\"Analisi I\\","}}]}}]}',
      'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"\\"courseName\\":\\"Matematica\\",\\"date\\":\\"2027-01-20\\"}"}}]},"finish_reason":"tool_calls"}]}',
      'data: [DONE]',
    ]);
  }) as typeof fetch;
  const res = fakeRes();
  await chat(fakeReq({ body: body(uniq()) }), asRes(res));
  const sent = frames(res.written);
  assert.deepEqual(
    sent.filter((frame) => 'token' in frame).map((frame) => frame.token),
    ['Ci', 'ao'],
  );
  assert.deepEqual(sent.find((frame) => 'action' in frame)?.action, {
    type: 'add_exam',
    examName: 'Analisi I',
    courseName: 'Matematica',
    date: '2027-01-20',
  });
  assert.deepEqual(sent[sent.length - 1], { done: true });
});

test('a daily-limit 429 from OpenRouter, before any token, is a plain JSON 429 with its code', async () => {
  globalThis.fetch = (async (input: unknown) => {
    if (!String(input).includes('openrouter.ai')) return json(401, {});
    return json(429, { error: { code: 429, message: 'Rate limit exceeded: free-models-per-day' } });
  }) as typeof fetch;
  const res = fakeRes();
  await chat(fakeReq({ body: body(uniq()) }), asRes(res));
  assert.equal(res.statusCode, 429);
  assert.equal(res.writeHeadCalls.length, 0);
  assert.equal((res.body as { code: string }).code, 'openrouter_daily_limit');
  assert.match((res.body as { error: string }).error, /richieste gratuite/);
});

test('a failure after the first token travels inside the stream', async () => {
  globalThis.fetch = (async (input: unknown) => {
    if (!String(input).includes('openrouter.ai')) return json(401, {});
    return sse([
      'data: {"choices":[{"delta":{"content":"Ini"}}]}',
      'data: {"error":{"code":502,"message":"Provider disconnected"},"choices":[{"delta":{},"finish_reason":"error"}]}',
    ]);
  }) as typeof fetch;
  const res = fakeRes();
  await chat(fakeReq({ body: body(uniq()) }), asRes(res));
  assert.equal(res.writeHeadCalls.length, 1);
  const sent = frames(res.written);
  assert.deepEqual(sent[0], { token: 'Ini' });
  assert.equal(sent[1].code, 'ai_busy');
  assert.ok(res.ended);
});
