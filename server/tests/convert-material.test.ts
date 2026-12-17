import assert from 'node:assert/strict';
import { afterEach, before, beforeEach, mock, test } from 'node:test';

import { asRes, fakeReq, fakeRes, json, makeClock, openRouterReply } from './helpers';

const realFetch = globalThis.fetch;
const env = { ...process.env };
type Handler = (req: unknown, res: unknown) => Promise<void>;
let convert: Handler;
type Part = Record<string, unknown>;
let sent: { messages: { role: string; content: string | Part[] }[]; plugins?: unknown }[] = [];
let uid = 0;
const uniq = () => `conv-${process.pid}-${++uid}-abcd`;

before(async () => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.VERCEL_ENV;
  delete process.env.OPENROUTER_FREE_MODELS;
  process.env.NODE_ENV = 'test';
  convert = (await import('../api/ai/convert-material')).default as unknown as Handler;
});

beforeEach(() => {
  sent = [];
  makeClock((impl) => mock.method(Date, 'now', impl));
  globalThis.fetch = (async (_input: unknown, init?: { body?: string }) => {
    sent.push(JSON.parse(String(init?.body)));
    return openRouterReply('```markdown\n# Titolo\n\ntesto\n```');
  }) as typeof fetch;
});

afterEach(() => {
  mock.restoreAll();
  globalThis.fetch = realFetch;
  process.env = { ...env };
});

async function run(body: Record<string, unknown>) {
  const res = fakeRes();
  await convert(fakeReq({ body: { installId: uniq(), ...body } }), asRes(res));
  return res;
}

test('a PDF goes to OpenRouter as a file part with the free parser, and the answer is unwrapped', async () => {
  const res = await run({ kind: 'file', mimeType: 'application/pdf', dataBase64: 'JVBERi0=' });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { markdown: '# Titolo\n\ntesto' });
  const parts = sent[0].messages[1].content as Part[];
  assert.deepEqual(parts[0], {
    type: 'file',
    file: { filename: 'materiale.pdf', file_data: 'data:application/pdf;base64,JVBERi0=' },
  });
  assert.equal(parts[1].type, 'text');
  assert.deepEqual(sent[0].plugins, [{ id: 'file-parser', pdf: { engine: 'cloudflare-ai' } }]);
});

test('a photo goes as an image part, with no PDF parser', async () => {
  const res = await run({ kind: 'file', mimeType: 'image/jpeg', dataBase64: '/9j/4AAQ' });
  assert.equal(res.statusCode, 200);
  const parts = sent[0].messages[1].content as Part[];
  assert.deepEqual(parts[0], { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,/9j/4AAQ' } });
  assert.equal(sent[0].plugins, undefined);
});

test('pasted text goes through the model as text, not as a file', async () => {
  const res = await run({ kind: 'text', text: 'Le derivate misurano la variazione di una funzione.' });
  assert.equal(res.statusCode, 200);
  assert.equal(typeof sent[0].messages[1].content, 'string');
  assert.match(String(sent[0].messages[1].content), /derivate misurano/);
});

test('rejections cost nothing: no model call for bad format, oversize, empty or unknown bodies', async () => {
  const cases: [Record<string, unknown>, number, string][] = [
    [{ kind: 'file', mimeType: 'video/mp4', dataBase64: 'AAAA' }, 415, 'unsupported_format'],
    [{ kind: 'file', mimeType: 'image/heic', dataBase64: 'AAAA' }, 415, 'heic_unsupported'],
    [{ kind: 'file', mimeType: 'application/pdf', dataBase64: 'A'.repeat(5_000_000) }, 413, 'too_large'],
    [{ kind: 'file', mimeType: 'application/pdf' }, 400, 'bad_request'],
    [{ kind: 'text', text: 'corto' }, 400, 'bad_request'],
    [{ kind: 'boh' }, 400, 'bad_request'],
    [{}, 400, 'bad_request'],
  ];
  for (const [body, status, code] of cases) {
    const res = await run(body);
    assert.equal(res.statusCode, status, JSON.stringify(body).slice(0, 60));
    assert.equal((res.body as { code: string }).code, code);
  }
  assert.equal(sent.length, 0);
});

test('links to private addresses and video sites are refused before any model call', async () => {
  const priv = await run({ kind: 'link', url: 'https://169.254.169.254/latest/meta-data' });
  assert.equal(priv.statusCode, 422);
  assert.equal((priv.body as { code: string }).code, 'private_address');
  const video = await run({ kind: 'link', url: 'https://www.youtube.com/watch?v=abc' });
  assert.equal(video.statusCode, 415);
  assert.equal(sent.length, 0);
});

test('no OpenRouter key: 401 before reading anything or calling the model', async () => {
  const res = fakeRes();
  await convert(
    fakeReq({ headers: { 'x-openrouter-key': '' }, body: { installId: uniq(), kind: 'text', text: 'Testo abbastanza lungo.' } }),
    asRes(res),
  );
  assert.equal(res.statusCode, 401);
  assert.equal((res.body as { code: string }).code, 'openrouter_key_missing');
  assert.equal(sent.length, 0);
});

test('a provider failure answers with the generic message, never the raw error', async () => {
  globalThis.fetch = (async () => json(500, { error: { message: 'SECRET quota detail' } })) as typeof fetch;
  const res = await run({ kind: 'text', text: 'Testo abbastanza lungo da essere accettato.' });
  assert.equal(res.statusCode, 502);
  assert.doesNotMatch(JSON.stringify(res.body), /SECRET/);
});

// --- Storage path (files over ~3 MB) -----------------------------------------------------

type Call = { url: string; method: string };

function mockStorage(opts: { object?: Response | (() => Response); user?: string } = {}) {
  const calls: Call[] = [];
  process.env.SUPABASE_URL = 'https://x.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key';
  globalThis.fetch = (async (input: unknown, init?: { method?: string; body?: string }) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    calls.push({ url, method });
    if (url.includes('/auth/v1/user')) return json(200, { id: opts.user ?? 'u1' });
    if (url.includes('/rest/v1/subscriptions')) return json(200, []);
    if (url.includes('/storage/v1/object/materials/')) {
      if (method === 'DELETE') return json(200, {});
      const object = opts.object;
      return typeof object === 'function' ? object() : (object ?? new Response(Buffer.from('%PDF-1.4 fake'), { status: 200 }));
    }
    sent.push(JSON.parse(String(init?.body)));
    return openRouterReply('# Dal file grande');
  }) as typeof fetch;
  return calls;
}

async function runAuthed(body: Record<string, unknown>, token = 'tok') {
  const res = fakeRes();
  await convert(fakeReq({ headers: { authorization: `Bearer ${token}` }, body }), asRes(res));
  return res;
}

test('storage: downloads the student\'s own file, converts it and deletes it afterwards', async () => {
  const calls = mockStorage();
  const res = await runAuthed({ kind: 'storage', path: 'u1/lezione.pdf', mimeType: 'application/pdf' });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { markdown: '# Dal file grande' });
  assert.equal((sent[0].messages[1].content as Part[])[0].type, 'file');
  const storage = calls.filter((c) => c.url.includes('/storage/'));
  assert.deepEqual(storage.map((c) => c.method), ['GET', 'DELETE']);
});

test('storage: a path in someone else\'s folder, or with traversal, is refused and nothing is read', async () => {
  const calls = mockStorage();
  for (const path of ['u2/x.pdf', 'u1/../u2/x.pdf', 'u1/a/b.pdf', 'x.pdf', 'u1/']) {
    const res = await runAuthed({ kind: 'storage', path, mimeType: 'application/pdf' });
    assert.equal(res.statusCode, 403, path);
  }
  assert.equal(calls.filter((c) => c.url.includes('/storage/')).length, 0);
  assert.equal(sent.length, 0);
});

test('storage: anonymous callers are asked to sign in', async () => {
  mockStorage();
  const res = await run({ kind: 'storage', path: 'u1/x.pdf', mimeType: 'application/pdf' });
  assert.equal(res.statusCode, 401);
  assert.equal((res.body as { code: string }).code, 'auth_required');
});

test('storage: a missing file answers 404 and an oversized one 413, never a model call', async () => {
  mockStorage({ object: new Response('nope', { status: 404 }) });
  const missing = await runAuthed({ kind: 'storage', path: 'u1/x.pdf', mimeType: 'application/pdf' });
  assert.equal(missing.statusCode, 404);

  mockStorage({ object: () => new Response('x', { status: 200, headers: { 'content-length': String(13 * 1024 * 1024) } }) });
  const big = await runAuthed({ kind: 'storage', path: 'u1/x.pdf', mimeType: 'application/pdf' });
  assert.equal(big.statusCode, 413);
  assert.equal(sent.length, 0);
});

test('storage: the file is deleted even when the model fails', async () => {
  const calls = mockStorage();
  const inner = globalThis.fetch;
  globalThis.fetch = (async (input: unknown, init?: { method?: string; body?: string }) =>
    String(input).includes('openrouter.ai') ? json(500, { error: 'boom' }) : inner(input as never, init as never)) as typeof fetch;
  const res = await runAuthed({ kind: 'storage', path: 'u1/x.pdf', mimeType: 'application/pdf' });
  assert.equal(res.statusCode, 502);
  assert.ok(calls.some((c) => c.method === 'DELETE'));
});
