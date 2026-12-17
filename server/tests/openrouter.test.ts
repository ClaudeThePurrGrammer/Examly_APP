import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import { AUREY_TOOLS } from '../lib/aurey/actions';
import {
  AIError,
  FREE_ROUTER_MODEL,
  buildRequestBody,
  errorFor,
  freeModels,
  generateText,
  isFreeModel,
  parseJSONResponse,
  streamText,
  toJsonSchema,
  toOpenAITools,
} from '../lib/openrouter';
import { TEST_OPENROUTER_KEY, json, openRouterReply, sse } from './helpers';

const realFetch = globalThis.fetch;
const env = { ...process.env };

beforeEach(() => {
  delete process.env.OPENROUTER_FREE_MODELS;
});

afterEach(() => {
  globalThis.fetch = realFetch;
  process.env = { ...env };
});

const base = { apiKey: TEST_OPENROUTER_KEY, prompt: 'Ciao' };

test('Gemini-style schemas become standard JSON Schema, property names untouched', () => {
  const converted = toJsonSchema({
    type: 'OBJECT',
    propertyOrdering: ['type', 'items'],
    properties: {
      type: { type: 'STRING', description: 'a property called "type"' },
      items: { type: 'ARRAY', items: { type: 'INTEGER' } },
      note: { type: 'STRING', nullable: true },
    },
    required: ['type'],
  });
  assert.deepEqual(converted, {
    type: 'object',
    properties: {
      type: { type: 'string', description: 'a property called "type"' },
      items: { type: 'array', items: { type: 'integer' } },
      note: { type: ['string', 'null'] },
    },
    required: ['type'],
  });
});

test("Aurey's tools become OpenAI-style function tools", () => {
  const tools = toOpenAITools(AUREY_TOOLS);
  const declared = (AUREY_TOOLS[0] as { functionDeclarations: { name: string }[] }).functionDeclarations;
  assert.equal(tools.length, declared.length);
  assert.deepEqual(
    tools.map((tool) => tool.function.name),
    declared.map((declaration) => declaration.name),
  );
  for (const tool of tools) {
    assert.equal(tool.type, 'function');
    assert.equal((tool.function.parameters as { type: string }).type, 'object');
  }
});

test('only free models are ever requested, and the free router is always the last resort', () => {
  assert.deepEqual(freeModels(), [FREE_ROUTER_MODEL]);
  process.env.OPENROUTER_FREE_MODELS = ' a/one:free , anthropic/claude-sonnet-4.5, openrouter/auto, a/one:free, b/two:free ';
  assert.deepEqual(freeModels(), ['a/one:free', 'b/two:free', FREE_ROUTER_MODEL]);
  assert.equal(isFreeModel('openrouter/auto'), false);
  const body = buildRequestBody(base, false);
  assert.deepEqual(body.models, ['a/one:free', 'b/two:free', FREE_ROUTER_MODEL]);
  assert.equal(body.model, undefined);
});

test('a plain request has no JSON format, tools, provider filter or plugins', () => {
  const body = buildRequestBody({ ...base, systemInstruction: 'Sei Aurey.' }, false);
  assert.equal(body.model, FREE_ROUTER_MODEL);
  assert.deepEqual(body.messages, [
    { role: 'system', content: 'Sei Aurey.' },
    { role: 'user', content: 'Ciao' },
  ]);
  for (const key of ['response_format', 'tools', 'provider', 'plugins', 'stream']) {
    assert.equal(body[key], undefined, key);
  }
  assert.equal(buildRequestBody(base, true).stream, true);
});

test('a PDF asks for the free parser explicitly; an image does not', () => {
  const pdf = buildRequestBody({ ...base, attachments: [{ mimeType: 'application/pdf', data: 'JVBE' }] }, false);
  assert.deepEqual(pdf.plugins, [{ id: 'file-parser', pdf: { engine: 'cloudflare-ai' } }]);
  const image = buildRequestBody({ ...base, attachments: [{ mimeType: 'image/png', data: 'iVBO' }] }, false);
  assert.equal(image.plugins, undefined);
  const [message] = image.messages as { content: { type: string }[] }[];
  assert.deepEqual(
    message.content.map((part) => part.type),
    ['image_url', 'text'],
  );
});

test('OpenRouter status codes map to what the student can do', () => {
  const code = (status: number, body: unknown = null) => errorFor(status, body).code;
  assert.equal(code(400), 'bad_request');
  assert.equal(code(401), 'key_invalid');
  assert.equal(code(402), 'no_credit');
  assert.equal(code(403), 'blocked');
  assert.equal(code(404, { error: { message: 'No endpoints found matching your data policy' } }), 'privacy');
  assert.equal(code(404, { error: { message: 'Model not found' } }), 'unavailable');
  assert.equal(code(408), 'timeout');
  assert.equal(code(429, { error: { message: 'Rate limit exceeded: free-models-per-day' } }), 'daily_limit');
  assert.equal(code(429, { error: { message: 'x', metadata: { limit_source: 'upstream_provider_shared_pool' } } }), 'busy');
  assert.equal(code(429, { error: { message: 'x', metadata: { provider_code: 'rate_limited' } } }), 'busy');
  assert.equal(code(429, { error: { message: 'Rate limit exceeded: free-models-per-min.' } }), 'rate_limited');
  assert.equal(code(502), 'busy');
  assert.equal(code(503), 'busy');
  assert.equal(code(500), 'unavailable');
});

test('a busy provider is retried once; a bad key is not retried', async () => {
  let calls = 0;
  globalThis.fetch = (async () => (++calls === 1 ? json(503, {}) : openRouterReply('Fatto'))) as typeof fetch;
  assert.equal(await generateText(base), 'Fatto');
  assert.equal(calls, 2);

  calls = 0;
  globalThis.fetch = (async () => {
    calls++;
    return json(401, { error: { message: 'User not found.' } });
  }) as typeof fetch;
  await assert.rejects(generateText(base), (error: unknown) => error instanceof AIError && error.code === 'key_invalid');
  assert.equal(calls, 1);
});

test('an error inside a 200 body and an empty answer are failures', async () => {
  globalThis.fetch = (async () => json(200, { error: { code: 429, message: 'free-models-per-day' } })) as typeof fetch;
  await assert.rejects(generateText(base), (error: unknown) => error instanceof AIError && error.code === 'daily_limit');
  globalThis.fetch = (async () => openRouterReply('   ')) as typeof fetch;
  await assert.rejects(generateText(base), (error: unknown) => error instanceof AIError && error.code === 'empty');
});

test('a stream that fails midway ends with an AIError, after the text that did arrive', async () => {
  globalThis.fetch = (async () =>
    sse([
      'data: {"choices":[{"delta":{"content":"Inizio"}}]}',
      'data: {"error":{"code":502,"message":"Provider disconnected"},"choices":[{"delta":{"content":""},"finish_reason":"error"}]}',
    ])) as typeof fetch;
  const deltas: string[] = [];
  await assert.rejects(
    streamText(base, (delta) => deltas.push(delta)),
    (error: unknown) => error instanceof AIError && error.code === 'busy',
  );
  assert.deepEqual(deltas, ['Inizio']);
});

test('JSON wrapped in a code fence is still read', () => {
  assert.deepEqual(parseJSONResponse('```json\n{"ok":true}\n```'), { ok: true });
  assert.throws(() => parseJSONResponse('non è json'), AIError);
});
