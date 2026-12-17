import type { VercelRequest, VercelResponse } from '@vercel/node';

/** Fake response recording everything a handler does to it. */
export function fakeRes() {
  const r = {
    statusCode: 0,
    body: undefined as unknown,
    headers: {} as Record<string, string>,
    writeHeadCalls: [] as unknown[][],
    written: [] as string[],
    ended: false,
    headersSent: false,
    status(code: number) {
      r.statusCode = code;
      return r;
    },
    json(b: unknown) {
      r.body = b;
      return r;
    },
    setHeader(k: string, v: string) {
      r.headers[k] = v;
      return r;
    },
    writeHead(...args: unknown[]) {
      r.writeHeadCalls.push(args);
      r.headersSent = true;
      return r;
    },
    write(s: string) {
      r.written.push(s);
      return true;
    },
    end() {
      r.ended = true;
      return r;
    },
  };
  return r;
}

/** A well-formed (fake) OpenRouter key, the shape ai-guard.ts accepts. Sent by fakeReq unless overridden. */
export const TEST_OPENROUTER_KEY = `sk-or-v1-${'0'.repeat(64)}`;

export function fakeReq(opts: { headers?: Record<string, string>; body?: unknown; method?: string } = {}) {
  return {
    method: opts.method ?? 'POST',
    headers: { 'x-real-ip': '9.9.9.9', 'x-openrouter-key': TEST_OPENROUTER_KEY, ...(opts.headers ?? {}) },
    body: opts.body ?? {},
    on() {},
  } as unknown as VercelRequest;
}

export const asRes = (r: ReturnType<typeof fakeRes>) => r as unknown as VercelResponse;

/** Mocks Date.now; the returned tick() moves the clock past the 70 s per-minute window. */
export function makeClock(mockFn: (impl: () => number) => void) {
  let t = Date.now();
  mockFn(() => t);
  return () => {
    t += 61_000;
  };
}

export const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

/** An OpenRouter chat completion answering `content`. */
export const openRouterReply = (content: string, model = 'test/model:free') =>
  json(200, { model, choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }] });

/** An OpenRouter stream made of these server-sent-event lines. */
export const sse = (lines: string[]) =>
  new Response(lines.map((line) => `${line}\n\n`).join(''), {
    status: 200,
    headers: { 'content-type': 'text/event-stream' },
  });
