import assert from 'node:assert/strict';
import { afterEach, before, beforeEach, mock, test } from 'node:test';

import { checkServicePlan, type ServicePlanCandidate } from '../lib/service-plan';
import { asRes, fakeReq, fakeRes, makeClock, openRouterReply } from './helpers';

const realFetch = globalThis.fetch;
const env = { ...process.env };
type Handler = (req: unknown, res: unknown) => Promise<void>;
type SentBody = { model?: string; models?: string[]; messages: { role: string; content: string }[] };

let planBuild: Handler;
let sent: SentBody[] = [];
let reply: unknown = null;
let ip = 0;

const TOPICS: ServicePlanCandidate[] = [
  { id: 't1', title: 'Integrali multipli', masteryPercent: 25, weight: 3, wasSkippedBefore: false },
  { id: 't2', title: 'Serie di funzioni', masteryPercent: 0, weight: 2, wasSkippedBefore: true },
  { id: 't3', title: 'Equazioni differenziali', masteryPercent: 75, weight: 1, wasSkippedBefore: false },
];

before(async () => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.VERCEL_ENV;
  delete process.env.OPENROUTER_FREE_MODELS;
  delete process.env.OPENROUTER_SERVICE_MODELS;
  process.env.NODE_ENV = 'test';
  planBuild = (await import('../api/ai/plan-build')).default as unknown as Handler;
});

beforeEach(() => {
  sent = [];
  reply = {
    reply: 'Bastano.',
    tasks: [
      { topicId: 't2', minutes: 30, rationale: 'La più debole.' },
      { topicId: 't1', minutes: 25, rationale: 'Pesa di più.' },
    ],
    consideredFactors: ['Preparazione', 'Sessione saltata'],
  };
  makeClock((impl) => mock.method(Date, 'now', impl));
  globalThis.fetch = (async (_input: unknown, init?: { body?: string }) => {
    sent.push(JSON.parse(String(init?.body)) as SentBody);
    return openRouterReply(JSON.stringify(reply));
  }) as typeof fetch;
});

afterEach(() => {
  mock.restoreAll();
  globalThis.fetch = realFetch;
  process.env = { ...env };
});

async function run(body: Record<string, unknown> = {}) {
  const res = fakeRes();
  ip += 1;
  await planBuild(
    fakeReq({
      headers: { 'x-real-ip': `10.0.0.${ip}` },
      body: { examName: 'Analisi II', daysLeft: 12, availableMinutes: 60, topics: TOPICS, ...body },
    }),
    asRes(res),
  );
  return res;
}

test('a plan within the rules comes back as the model chose it', async () => {
  const res = await run({ requestNotes: ['più sugli argomenti deboli'] });
  assert.equal(res.statusCode, 200);
  const body = res.body as { tasks: { topicId: string; minutes: number }[]; reply: string };
  assert.deepEqual(
    body.tasks.map((task) => [task.topicId, task.minutes]),
    [
      ['t2', 30],
      ['t1', 25],
    ],
  );
  assert.equal(body.reply, 'Bastano.');
  const prompt = sent[0].messages[sent[0].messages.length - 1].content;
  assert.match(prompt, /non supera 60/);
  assert.match(prompt, /più sugli argomenti deboli/);
});

test('service requests use OPENROUTER_SERVICE_MODELS, not the chat list', async () => {
  process.env.OPENROUTER_FREE_MODELS = 'chat/model:free';
  process.env.OPENROUTER_SERVICE_MODELS = 'service/model:free,paid/model';
  await run();
  const models = sent[0].models ?? [sent[0].model];
  assert.deepEqual(models, ['service/model:free', 'openrouter/free']);
});

test('a plan over the time available is refused with 422, so the app uses its own', async () => {
  reply = { reply: '', tasks: [{ topicId: 't1', minutes: 90, rationale: '' }], consideredFactors: [] };
  const res = await run();
  assert.equal(res.statusCode, 422);
  assert.equal((res.body as { code: string }).code, 'ai_plan_invalid');
});

test('a topic the app does not have is refused', async () => {
  reply = { reply: '', tasks: [{ topicId: 'invented', minutes: 20, rationale: '' }], consideredFactors: [] };
  const res = await run();
  assert.equal(res.statusCode, 422);
});

test('less than ten minutes is a 400 that never reaches the model', async () => {
  const res = await run({ availableMinutes: 5 });
  assert.equal(res.statusCode, 400);
  assert.equal(sent.length, 0);
});

test('malformed topics are a 400 that never reaches the model', async () => {
  const res = await run({ topics: [{ id: 't1' }] });
  assert.equal(res.statusCode, 400);
  assert.equal(sent.length, 0);
});

test('checkServicePlan: short, repeated, too many and fractional tasks', () => {
  const task = (topicId: string, minutes: number) => ({ topicId, minutes, rationale: 'x' });
  assert.equal(checkServicePlan({ tasks: [task('t1', 5)] }, TOPICS, 60).ok, false);
  assert.equal(checkServicePlan({ tasks: [task('t1', 20), task('t1', 20)] }, TOPICS, 60).ok, false);
  assert.equal(checkServicePlan({ tasks: [] }, TOPICS, 60).ok, false);
  const many = ['t1', 't2', 't3', 't4', 't5'].map((id) => task(id, 10));
  assert.equal(
    checkServicePlan(
      { tasks: many },
      [...TOPICS, { ...TOPICS[0], id: 't4' }, { ...TOPICS[0], id: 't5' }],
      100,
    ).ok,
    false,
  );
  const rounded = checkServicePlan({ tasks: [task('t1', 19.6)] }, TOPICS, 60);
  assert.ok(rounded.ok && rounded.plan.tasks[0].minutes === 20);
});
