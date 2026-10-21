import assert from 'node:assert/strict';
import { afterEach, before, beforeEach, mock, test } from 'node:test';

import { asRes, fakeReq, fakeRes, json, makeClock } from './helpers';

const realFetch = globalThis.fetch;
const env = { ...process.env };
type Handler = (req: unknown, res: unknown) => Promise<void>;
let quiz: Handler;
let prompts: string[] = [];
let uid = 0;
const uniq = () => `quiz-${process.pid}-${++uid}-abcd`;

before(async () => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.VERCEL_ENV;
  process.env.NODE_ENV = 'test';
  quiz = (await import('../api/ai/quiz')).default as unknown as Handler;
});

beforeEach(() => {
  prompts = [];
  process.env.GEMINI_API_KEY = 'test-key';
  makeClock((impl) => mock.method(Date, 'now', impl));
  globalThis.fetch = (async (_input: unknown, init?: { body?: string }) => {
    const sent = JSON.parse(String(init?.body)) as { contents: { parts: { text: string }[] }[] };
    prompts.push(sent.contents[0].parts[0].text);
    const questions = [{ prompt: 'Q?', choices: ['a', 'b', 'c', 'd'], correctChoiceIndex: 1 }];
    return json(200, { candidates: [{ content: { parts: [{ text: JSON.stringify(questions) }] } }] });
  }) as typeof fetch;
});

afterEach(() => {
  mock.restoreAll();
  globalThis.fetch = realFetch;
  process.env = { ...env };
});

async function run(extra: Record<string, unknown>) {
  const res = fakeRes();
  await quiz(fakeReq({ body: { topicTitle: 'Derivate', installId: uniq(), ...extra } }), asRes(res));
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

test('missing title -> 400 and no Gemini call', async () => {
  const res = fakeRes();
  await quiz(fakeReq({ body: { topicTitle: '   ' } }), asRes(res));
  assert.equal(res.statusCode, 400);
  assert.equal(prompts.length, 0);
});
