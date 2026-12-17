import {
  buildAuthUrl,
  codeFromCallbackUrl,
  exchangeCodeForKey,
  normalizePastedCode,
  OPENROUTER_AUTH_URL,
  OPENROUTER_KEYS_URL,
} from '@/features/openrouter/openrouter-auth';
import {
  FREE_ROUTER_MODEL,
  isFreeModel,
  OPENROUTER_CHAT_URL,
  sendFreeChat,
} from '@/features/openrouter/openrouter-chat';
import { apiErrorFor, OpenRouterError } from '@/features/openrouter/openrouter-errors';
import { fetchFreeRequestsToday, OPENROUTER_KEY_INFO_URL } from '@/features/openrouter/openrouter-key-info';
import { maskKey } from '@/features/openrouter/openrouter-key-store';
import { base64ToBase64Url, bytesToBase64, verifierFromBytes } from '@/features/openrouter/pkce';

// RFC 7636, Appendix B: 32 example bytes, the verifier they make, and its S256 challenge.
const RFC_OCTETS = [
  116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191,
  240, 91, 88, 5, 88, 83, 132, 141, 121,
];
const RFC_VERIFIER = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
const RFC_CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';
// The same SHA-256 digest in standard base64, the form expo-crypto returns.
const RFC_CHALLENGE_BASE64 = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw+cM=';

// RFC 4648, section 10.
const BASE64_VECTORS: [string, string][] = [
  ['', ''],
  ['f', 'Zg=='],
  ['fo', 'Zm8='],
  ['foo', 'Zm9v'],
  ['foob', 'Zm9vYg=='],
  ['fooba', 'Zm9vYmE='],
  ['foobar', 'Zm9vYmFy'],
];

const CALLBACK = 'exp://192.168.1.5:8081/--/dev/openrouter';
const KEY = 'sk-or-v1-0123456789abcdef0123456789abcdef';
const DAILY_MESSAGE = 'Rate limit exceeded: free-models-per-day';

const ascii = (text: string) => Uint8Array.from(text.split('').map((char) => char.charCodeAt(0)));

type FetchInit = Parameters<typeof fetch>[1];
type Call = { url: string; init: FetchInit };

/** A fetch that records each call and answers with one status and body (or a body that is not JSON). */
function fakeFetch(status: number, body: unknown, { notJson = false } = {}) {
  const calls: Call[] = [];
  const fetchImpl = (async (url: unknown, init?: FetchInit) => {
    calls.push({ url: String(url), init });
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => {
        if (notJson) throw new SyntaxError('Unexpected token <');
        return body;
      },
    };
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}

const offline = (async () => {
  throw new TypeError('Network request failed');
}) as unknown as typeof fetch;

/** The OpenRouterError a promise rejects with. */
async function failure(promise: Promise<unknown>): Promise<OpenRouterError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof OpenRouterError) return error;
    throw error;
  }
  throw new Error('expected an OpenRouterError');
}

function paramsOf(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const part of url.slice(url.indexOf('?') + 1).split('&')) {
    const equals = part.indexOf('=');
    params[decodeURIComponent(part.slice(0, equals))] = decodeURIComponent(part.slice(equals + 1));
  }
  return params;
}

describe('PKCE', () => {
  it('encodes base64 like RFC 4648, high bytes included', () => {
    for (const [text, expected] of BASE64_VECTORS) {
      expect(bytesToBase64(ascii(text))).toBe(expected);
    }
    expect(bytesToBase64(Uint8Array.from([0xff, 0xfe, 0xfd]))).toBe('//79');
    expect(bytesToBase64(Uint8Array.from([0xfb, 0xff]))).toBe('+/8=');
  });

  it('turns base64 into base64url without padding', () => {
    expect(base64ToBase64Url('+/8=')).toBe('-_8');
    expect(base64ToBase64Url(RFC_CHALLENGE_BASE64)).toBe(RFC_CHALLENGE);
  });

  it('turns the RFC 7636 example bytes into the example verifier', () => {
    expect(verifierFromBytes(Uint8Array.from(RFC_OCTETS))).toBe(RFC_VERIFIER);
  });

  it('makes a 43-character URL-safe verifier and refuses fewer than 32 bytes', () => {
    const verifier = verifierFromBytes(Uint8Array.from({ length: 32 }, (_, index) => 255 - index * 7));
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(() => verifierFromBytes(new Uint8Array(31))).toThrow();
  });
});

describe('buildAuthUrl', () => {
  it('asks for an S256 challenge and names the key', () => {
    const url = buildAuthUrl({ challenge: RFC_CHALLENGE, callbackUrl: CALLBACK });
    expect(url.startsWith(`${OPENROUTER_AUTH_URL}?`)).toBe(true);
    expect(paramsOf(url)).toEqual({
      callback_url: CALLBACK,
      code_challenge: RFC_CHALLENGE,
      code_challenge_method: 'S256',
      key_label: 'Examly',
    });
  });

  it('leaves out the return address for the flow where OpenRouter shows the code', () => {
    const url = buildAuthUrl({ challenge: 'abc', callbackUrl: null, keyLabel: 'Examly test' });
    expect(url).not.toContain('callback_url');
    expect(url).toContain('key_label=Examly%20test');
    expect(paramsOf(url)).toEqual({
      code_challenge: 'abc',
      code_challenge_method: 'S256',
      key_label: 'Examly test',
    });
  });
});

describe('codeFromCallbackUrl', () => {
  it('reads the code from the return address', () => {
    expect(codeFromCallbackUrl(`${CALLBACK}?code=abc123`)).toBe('abc123');
    expect(codeFromCallbackUrl('examly://dev/openrouter?state=1&code=a%2Bb#end')).toBe('a+b');
  });

  it('returns null when there is no usable code', () => {
    expect(codeFromCallbackUrl('https://openrouter.ai/auth')).toBeNull();
    expect(codeFromCallbackUrl(`${CALLBACK}?code=`)).toBeNull();
    expect(codeFromCallbackUrl(`${CALLBACK}?error=access_denied`)).toBeNull();
    expect(codeFromCallbackUrl(`${CALLBACK}?code=%E0%A4%A`)).toBeNull();
  });
});

describe('normalizePastedCode', () => {
  it('accepts the bare code, code=…, quotes and spaces, or the whole address', () => {
    expect(normalizePastedCode('  abc123 \n')).toBe('abc123');
    expect(normalizePastedCode('"abc123"')).toBe('abc123');
    expect(normalizePastedCode('code=abc123')).toBe('abc123');
    expect(normalizePastedCode(`${CALLBACK}?code=xyz`)).toBe('xyz');
  });

  it('rejects an empty paste or more than one word', () => {
    expect(normalizePastedCode('   ')).toBeNull();
    expect(normalizePastedCode('two words')).toBeNull();
  });
});

describe('exchangeCodeForKey', () => {
  it('posts the code and the verifier, and returns the key', async () => {
    const { fetchImpl, calls } = fakeFetch(200, { key: KEY });
    await expect(exchangeCodeForKey('c0de', RFC_VERIFIER, fetchImpl)).resolves.toBe(KEY);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(OPENROUTER_KEYS_URL);
    expect(calls[0]?.init?.method).toBe('POST');
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual({
      code: 'c0de',
      code_verifier: RFC_VERIFIER,
      code_challenge_method: 'S256',
    });
  });

  it('explains an expired or invalid code (403) and keeps OpenRouter’s words', async () => {
    const { fetchImpl } = fakeFetch(403, { error: { message: 'Authorization code expired' } });
    const error = await failure(exchangeCodeForKey('old', RFC_VERIFIER, fetchImpl));
    expect(error.kind).toBe('expired-code');
    expect(error.detail).toBe('Authorization code expired');
  });

  it('reports another refusal with its status', async () => {
    const { fetchImpl } = fakeFetch(400, { error: { message: 'Invalid code_challenge_method' } });
    const error = await failure(exchangeCodeForKey('x', RFC_VERIFIER, fetchImpl));
    expect(error.kind).toBe('bad-code');
    expect(error.status).toBe(400);
    expect(error.detail).toBe('Invalid code_challenge_method');
  });

  it('reports a reply without a key, and no connection', async () => {
    const empty = await failure(exchangeCodeForKey('x', RFC_VERIFIER, fakeFetch(200, {}).fetchImpl));
    expect(empty.kind).toBe('unexpected');
    expect((await failure(exchangeCodeForKey('x', RFC_VERIFIER, offline))).kind).toBe('network');
  });
});

describe('free models only', () => {
  it('knows which models are free', () => {
    expect(isFreeModel(FREE_ROUTER_MODEL)).toBe(true);
    expect(isFreeModel('meta-llama/llama-3.3-70b-instruct:free')).toBe(true);
    expect(isFreeModel('openrouter/auto')).toBe(false);
    expect(isFreeModel('anthropic/claude-sonnet-4.5')).toBe(false);
  });

  it('refuses a model that is not free without sending anything', async () => {
    const { fetchImpl, calls } = fakeFetch(200, {});
    const error = await failure(
      sendFreeChat(KEY, [{ role: 'user', content: 'Ciao' }], { model: 'openrouter/auto', fetchImpl }),
    );
    expect(error.kind).toBe('paid-model');
    expect(calls).toHaveLength(0);
  });
});

describe('sendFreeChat', () => {
  const question = [{ role: 'user' as const, content: 'Che cos’è una derivata?' }];

  it('sends the question to the free router with the student’s key', async () => {
    const { fetchImpl, calls } = fakeFetch(200, {
      model: 'qwen/qwen3-235b-a22b:free',
      choices: [{ message: { role: 'assistant', content: '  La derivata misura…  ' } }],
    });
    await expect(sendFreeChat(KEY, question, { fetchImpl })).resolves.toEqual({
      text: 'La derivata misura…',
      model: 'qwen/qwen3-235b-a22b:free',
    });
    expect(calls[0]?.url).toBe(OPENROUTER_CHAT_URL);
    const headers = calls[0]?.init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Bearer ${KEY}`);
    expect(headers['X-Title']).toBe('Examly');
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual({
      model: FREE_ROUTER_MODEL,
      messages: question,
    });
  });

  it('treats an error inside a 200 reply and an empty reply as failures', async () => {
    const limited = fakeFetch(200, { error: { code: 429, message: DAILY_MESSAGE } });
    const daily = await failure(sendFreeChat(KEY, question, { fetchImpl: limited.fetchImpl }));
    expect(daily.kind).toBe('daily-limit');
    const empty = fakeFetch(200, { choices: [{ message: { content: ' ' } }] });
    const blank = await failure(sendFreeChat(KEY, question, { fetchImpl: empty.fetchImpl }));
    expect(blank.kind).toBe('unexpected');
  });

  it('reports no connection, a timeout, and an HTTP error whose body is not JSON', async () => {
    expect((await failure(sendFreeChat(KEY, question, { fetchImpl: offline }))).kind).toBe('network');
    const controller = new AbortController();
    controller.abort();
    const aborted = await failure(
      sendFreeChat(KEY, question, { fetchImpl: offline, signal: controller.signal }),
    );
    expect(aborted.kind).toBe('timeout');
    const broken = fakeFetch(502, null, { notJson: true });
    const server = await failure(sendFreeChat(KEY, question, { fetchImpl: broken.fetchImpl }));
    expect(server.kind).toBe('server');
    expect(server.detail).toBeNull();
  });
});

describe('apiErrorFor', () => {
  const body = (message: string, metadata?: Record<string, unknown>) => ({ error: { message, metadata } });

  it('maps the status codes to what the student can do', () => {
    expect(apiErrorFor(401, body('No auth credentials found')).kind).toBe('invalid-key');
    expect(apiErrorFor(402, body('Insufficient credits')).kind).toBe('no-credit');
    expect(apiErrorFor(403, body('Flagged by moderation')).kind).toBe('blocked');
    expect(apiErrorFor(404, body('No endpoints found matching your data policy')).kind).toBe('no-endpoint');
    expect(apiErrorFor(408, null).kind).toBe('timeout');
    expect(apiErrorFor(503, null).kind).toBe('server');
    expect(apiErrorFor(418, null).kind).toBe('unexpected');
  });

  it('keeps the status and OpenRouter’s own message', () => {
    const error = apiErrorFor(401, body('No auth credentials found'));
    expect(error.status).toBe(401);
    expect(error.detail).toBe('No auth credentials found');
  });

  it('tells the free limits per minute and per day from a busy provider', () => {
    const perMinute = body('Rate limit exceeded: free-models-per-min. ', {
      limit_source: 'openrouter_free_tier_per_minute',
    });
    const perDay = body(DAILY_MESSAGE, { provider_name: null });
    const sharedPool = body('Provider returned error', { limit_source: 'upstream_provider_shared_pool' });
    const upstreamCode = body('Rate limit exceeded', {
      error_type: 'rate_limit_exceeded',
      provider_code: 'rate_limited',
    });
    const namedProvider = body('Provider returned error', { provider_name: 'Chutes', raw: 'rate-limited' });
    expect(apiErrorFor(429, perMinute).kind).toBe('rate-limited');
    expect(apiErrorFor(429, perDay).kind).toBe('daily-limit');
    for (const busy of [sharedPool, upstreamCode, namedProvider]) {
      expect(apiErrorFor(429, busy).kind).toBe('provider-busy');
    }
  });
});

describe('fetchFreeRequestsToday', () => {
  it('reads the free-model counter of the current UTC day with the student’s key', async () => {
    const { fetchImpl, calls } = fakeFetch(200, {
      data: { label: 'Examly', free_model_daily_requests: { used: 3, limit: 50, remaining: 47 } },
    });
    await expect(fetchFreeRequestsToday(KEY, fetchImpl)).resolves.toEqual({
      used: 3,
      limit: 50,
      remaining: 47,
    });
    expect(calls[0]?.url).toBe(OPENROUTER_KEY_INFO_URL);
    expect((calls[0]?.init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${KEY}`);
  });

  it('returns null without the counter, and maps errors', async () => {
    await expect(fetchFreeRequestsToday(KEY, fakeFetch(200, { data: {} }).fetchImpl)).resolves.toBeNull();
    const error = await failure(fetchFreeRequestsToday(KEY, fakeFetch(401, null).fetchImpl));
    expect(error.kind).toBe('invalid-key');
  });
});

describe('maskKey', () => {
  it('shows only the start and the last four characters', () => {
    expect(maskKey(KEY)).toBe('sk-or-v1-…cdef');
    expect(maskKey('short')).toBe('••••');
  });
});
