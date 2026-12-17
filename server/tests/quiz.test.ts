import assert from 'node:assert/strict';
import { afterEach, before, beforeEach, mock, test } from 'node:test';

import { TEST_OPENROUTER_KEY, asRes, fakeReq, fakeRes, json, makeClock, openRouterReply } from './helpers';

const realFetch = globalThis.fetch;
const env = { ...process.env };
type Handler = (req: unknown, res: unknown) => Promise<void>;
type SentBody = {
  model?: string;
  messages: { role: string; content: string }[];
  response_format?: { type: string; json_schema: { schema: Record<string, any> } };
  provider?: unknown;
};
let quiz: Handler;
let prompts: string[] = [];
let requests: { url: string; headers: Record<string, string>; body: SentBody }[] = [];
let uid = 0;
const uniq = () => `quiz-${process.pid}-${++uid}-abcd`;

before(async () => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.VERCEL_ENV;
  delete process.env.OPENROUTER_FREE_MODELS;
  process.env.NODE_ENV = 'test';
  quiz = (await import('../api/ai/quiz')).default as unknown as Handler;
});

beforeEach(() => {
  prompts = [];
  requests = [];
  makeClock((impl) => mock.method(Date, 'now', impl));
  globalThis.fetch = (async (input: unknown, init?: { body?: string; headers?: Record<string, string> }) => {
    const sent = JSON.parse(String(init?.body)) as SentBody;
    requests.push({ url: String(input), headers: init?.headers ?? {}, body: sent });
    prompts.push(sent.messages[sent.messages.length - 1].content);
    const questions = [{ prompt: 'Q?', choices: ['a', 'b', 'c', 'd'], correctChoiceIndex: 1 }];
    return openRouterReply(JSON.stringify(questions));
  }) as typeof fetch;
});

afterEach(() => {
  mock.restoreAll();
  globalThis.fetch = realFetch;
  process.env = { ...env };
});

async function run(extra: Record<string, unknown>, headers: Record<string, string> = {}) {
  const res = fakeRes();
  await quiz(fakeReq({ headers, body: { topicTitle: 'Derivate', installId: uniq(), ...extra } }), asRes(res));
  return res;
}

test('non-numeric questionCount/masteryPercent fall back to defaults, never NaN or free text', async () => {
  const res = await run({ questionCount: 'abc', masteryPercent: 'zzz' });
  assert.equal(res.statusCode, 200);
  assert.equal(prompts.length, 1);
  assert.match(prompts[0], /esattamente 5 domande/);
  assert.match(prompts[0], /stimata del 0%/);
  assert.doesNotMatch(prompts[0], /NaN|abc|zzz|undefined|null/);
});

test('numeric strings and non-finite numbers are also rejected (defaults used)', async () => {
  await run({ questionCount: '7', masteryPercent: '80' });
  await run({ questionCount: null, masteryPercent: null });
  for (const p of prompts) {
    assert.match(p, /esattamente 5 domande/);
    assert.match(p, /stimata del 0%/);
  }
});

test('valid numbers are clamped and rounded', async () => {
  await run({ questionCount: 99, masteryPercent: 250 });
  await run({ questionCount: -3, masteryPercent: 42.6 });
  assert.match(prompts[0], /esattamente 10 domande/);
  assert.match(prompts[0], /del 100%/);
  assert.match(prompts[1], /esattamente 1 domande/);
  assert.match(prompts[1], /del 43%/);
});

test('missing title -> 400 and no model call', async () => {
  const res = fakeRes();
  await quiz(fakeReq({ body: { topicTitle: '   ' } }), asRes(res));
  assert.equal(res.statusCode, 400);
  assert.equal(prompts.length, 0);
});

test('the request goes to the free router, with the student key and a standard JSON schema', async () => {
  const res = await run({});
  assert.equal(res.statusCode, 200);
  const [request] = requests;
  assert.equal(request.url, 'https://openrouter.ai/api/v1/chat/completions');
  assert.equal(request.headers.Authorization, `Bearer ${TEST_OPENROUTER_KEY}`);
  assert.equal(request.body.model, 'openrouter/free');
  assert.equal(request.body.response_format?.type, 'json_schema');
  const schema = request.body.response_format?.json_schema.schema;
  assert.equal(schema?.type, 'array');
  assert.equal(schema?.items.properties.prompt.type, 'string');
  assert.equal(schema?.items.properties.correctChoiceIndex.type, 'integer');
  assert.deepEqual(request.body.provider, { require_parameters: true });
});

test('no OpenRouter key -> 401 openrouter_key_missing, before any model call', async () => {
  for (const key of ['', 'not-a-key', 'sk-or-short']) {
    const res = await run({}, { 'x-openrouter-key': key });
    assert.equal(res.statusCode, 401, key);
    assert.equal((res.body as { code: string }).code, 'openrouter_key_missing');
  }
  assert.equal(requests.length, 0);
});

test('OpenRouter failures become messages the student can act on, never its raw words', async () => {
  const cases: [number, unknown, number, string][] = [
    [401, { error: { code: 401, message: 'SECRET User not found.' } }, 401, 'openrouter_key_invalid'],
    [
      429,
      { error: { code: 429, message: 'Rate limit exceeded: free-models-per-day', metadata: { provider_name: null } } },
      429,
      'openrouter_daily_limit',
    ],
    [
      429,
      {
        error: {
          code: 429,
          message: 'Rate limit exceeded: free-models-per-min.',
          metadata: { limit_source: 'openrouter_free_tier_per_minute' },
        },
      },
      429,
      'rate_limited',
    ],
    [404, { error: { code: 404, message: 'No endpoints found matching your data policy' } }, 409, 'openrouter_privacy'],
    [402, { error: { code: 402, message: 'Insufficient credits' } }, 402, 'openrouter_no_credit'],
    [500, { error: { code: 500, message: 'SECRET internal' } }, 502, 'ai_unavailable'],
  ];
  for (const [status, body, expected, code] of cases) {
    globalThis.fetch = (async () => json(status, body)) as typeof fetch;
    const res = await run({});
    assert.equal(res.statusCode, expected, code);
    assert.equal((res.body as { code: string }).code, code);
    assert.doesNotMatch(JSON.stringify(res.body), /SECRET/);
  }
});
