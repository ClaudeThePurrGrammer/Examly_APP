/**
 * Thin REST client for the Gemini API — no SDK dependency, just `fetch`.
 * This is the ONLY file that ever sees the provider API key: it reads it
 * from `process.env.GEMINI_API_KEY`, a server-side environment variable
 * that never ships to any client bundle.
 *
 * Docs: https://ai.google.dev/gemini-api/docs/text-generation
 * Free tier (no credit card required to start): https://ai.google.dev/gemini-api/docs/rate-limits
 */

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

/** Gemini's own subset of JSON Schema for `responseSchema` — types are UPPERCASE. */
export type GeminiSchema = Record<string, unknown>;

export type GenerateOptions = {
  systemInstruction?: string;
  prompt: string;
  /** When set, the model is constrained to return JSON matching this shape. */
  responseSchema?: GeminiSchema;
  temperature?: number;
  maxOutputTokens?: number;
  /** Lets a caller cancel/timeout the request — optional, existing callers are unaffected. */
  signal?: AbortSignal;
  /** Gemini function declarations (see server/lib/aurey/actions.ts) — optional, existing callers are unaffected. */
  tools?: unknown[];
};

/** One function call the model chose to make instead of (or alongside) plain text. */
export type GeminiFunctionCall = { name: string; args: Record<string, unknown> };

/** Google answered "busy" (503/429) on every attempt, fallback model included. */
export class GeminiOverloadedError extends Error {
  constructor() {
    super('Gemini sovraccarico: tutti i tentativi sono stati rifiutati.');
    this.name = 'GeminiOverloadedError';
  }
}

const BUSY_STATUSES = new Set([429, 503]);
/** Waits before each retry on the primary model (ms). */
const RETRY_DELAYS_MS = [1000, 2000];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function callModel(model: string, body: Record<string, unknown>, apiKey: string, signal?: AbortSignal) {
  return fetch(`${GEMINI_API_BASE}/models/${model}:generateContent`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify(body),
    signal,
  });
}

/**
 * Free-tier Gemini models get temporarily overloaded at peak times (503) or
 * rate-limited (429). Before failing: retry the primary model twice with a
 * short backoff, then try ONE lighter fallback model once. Any other error
 * fails immediately — retrying a bad request or a bad key only wastes time.
 */
async function fetchWithRetryAndFallback(
  model: string,
  body: Record<string, unknown>,
  apiKey: string,
  signal?: AbortSignal,
): Promise<Response> {
  let response = await callModel(model, body, apiKey, signal);

  for (const delay of RETRY_DELAYS_MS) {
    if (!BUSY_STATUSES.has(response.status)) break;
    await sleep(delay);
    response = await callModel(model, body, apiKey, signal);
  }

  const fallback = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.1-flash-lite';
  if (BUSY_STATUSES.has(response.status) && fallback && fallback !== model) {
    console.warn(`Gemini: ${model} occupato (${response.status}), provo il modello di riserva ${fallback}.`);
    response = await callModel(fallback, body, apiKey, signal);
  }

  if (BUSY_STATUSES.has(response.status)) {
    throw new GeminiOverloadedError();
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Gemini API error ${response.status}: ${detail.slice(0, 500)}`);
  }

  return response;
}

function buildGenerateBody(options: GenerateOptions): Record<string, unknown> {
  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts: [{ text: options.prompt }] }],
    generationConfig: {
      temperature: options.temperature ?? 0.6,
      maxOutputTokens: options.maxOutputTokens ?? 4096,
      ...(options.responseSchema
        ? { responseMimeType: 'application/json', responseSchema: options.responseSchema }
        : {}),
    },
  };
  if (options.systemInstruction) {
    body.systemInstruction = { parts: [{ text: options.systemInstruction }] };
  }
  if (options.tools) {
    body.tools = options.tools;
  }
  return body;
}

type GenerateCandidate = {
  content?: { parts?: { text?: string; thought?: boolean; functionCall?: GeminiFunctionCall }[] };
  finishReason?: string;
};

export async function generateWithGemini(options: GenerateOptions): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY non configurata sul backend (vedi server/README.md).');
  }
  const model = process.env.GEMINI_MODEL || 'gemini-3.6-flash';

  const body = buildGenerateBody(options);
  const response = await fetchWithRetryAndFallback(model, body, apiKey, options.signal);

  const data = (await response.json()) as {
    candidates?: GenerateCandidate[];
    promptFeedback?: { blockReason?: string };
  };

  if (data.promptFeedback?.blockReason) {
    throw new Error(`Gemini API: richiesta bloccata (${data.promptFeedback.blockReason}).`);
  }

  // Newer Gemini models "think" before answering: any part flagged as a
  // thought is internal reasoning and must never reach the student.
  const candidate = data.candidates?.[0];
  const text =
    candidate?.content?.parts
      ?.filter((part) => part.thought !== true)
      .map((part) => part.text ?? '')
      .join('') ?? '';
  if (candidate?.finishReason === 'MAX_TOKENS') {
    console.warn(`Gemini: risposta troncata (MAX_TOKENS, modello ${model}).`);
  }
  if (!text) {
    throw new Error('Gemini API: risposta vuota.');
  }
  return text;
}

export type ToolAwareResult = { text: string; functionCall?: GeminiFunctionCall };

/**
 * Same request as `generateWithGemini`, but for a tool-attached call where
 * the model may answer with a function call instead of (or alongside)
 * text — used only by Aurey's non-streaming fallback path.
 */
export async function generateWithGeminiTools(options: GenerateOptions): Promise<ToolAwareResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY non configurata sul backend (vedi server/README.md).');
  }
  const model = process.env.GEMINI_MODEL || 'gemini-3.6-flash';

  const body = buildGenerateBody(options);
  const response = await fetchWithRetryAndFallback(model, body, apiKey, options.signal);

  const data = (await response.json()) as {
    candidates?: GenerateCandidate[];
    promptFeedback?: { blockReason?: string };
  };

  if (data.promptFeedback?.blockReason) {
    throw new Error(`Gemini API: richiesta bloccata (${data.promptFeedback.blockReason}).`);
  }

  const candidate = data.candidates?.[0];
  const parts = candidate?.content?.parts?.filter((part) => part.thought !== true) ?? [];
  const text = parts.map((part) => part.text ?? '').join('');
  const functionCall = parts.find((part) => part.functionCall)?.functionCall;

  if (candidate?.finishReason === 'MAX_TOKENS') {
    console.warn(`Gemini: risposta troncata (MAX_TOKENS, modello ${model}).`);
  }
  if (!text && !functionCall) {
    throw new Error('Gemini API: risposta vuota.');
  }
  return { text, functionCall };
}

/** Parses the model's JSON output defensively — models sometimes wrap JSON in ```fences``` even when told not to. */
export function parseJSONResponse<T>(text: string): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    const match = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (match) return JSON.parse(match[1]) as T;
    throw new Error('Gemini API: la risposta non è JSON valido.');
  }
}

// --- Streaming (Aurey) ------------------------------------------------------
//
// Same request shape as generateWithGemini, but calls `:streamGenerateContent
// ?alt=sse` and hands each text delta to `onDelta` as it arrives, instead of
// waiting for the full response. Docs:
// https://ai.google.dev/api/generate-content#method:-models.streamgeneratecontent

type StreamChunk = {
  candidates?: {
    content?: { parts?: { text?: string; thought?: boolean; functionCall?: GeminiFunctionCall }[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string };
};

function callModelStream(model: string, body: Record<string, unknown>, apiKey: string, signal?: AbortSignal) {
  return fetch(`${GEMINI_API_BASE}/models/${model}:streamGenerateContent?alt=sse`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify(body),
    signal,
  });
}

/**
 * Opens a streaming connection, retrying/falling back exactly like
 * `fetchWithRetryAndFallback` — but only before any byte has reached our
 * own caller. Once a 200 response is streaming, there's no clean way to
 * retry mid-stream, so from that point on a failure just ends the stream.
 */
async function openStreamWithRetryAndFallback(
  model: string,
  body: Record<string, unknown>,
  apiKey: string,
  signal?: AbortSignal,
): Promise<Response> {
  let response = await callModelStream(model, body, apiKey, signal);

  for (const delay of RETRY_DELAYS_MS) {
    if (!BUSY_STATUSES.has(response.status)) break;
    await sleep(delay);
    response = await callModelStream(model, body, apiKey, signal);
  }

  const fallback = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.1-flash-lite';
  if (BUSY_STATUSES.has(response.status) && fallback && fallback !== model) {
    console.warn(`Gemini: ${model} occupato (${response.status}) in streaming, provo ${fallback}.`);
    response = await callModelStream(fallback, body, apiKey, signal);
  }

  if (BUSY_STATUSES.has(response.status)) {
    throw new GeminiOverloadedError();
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Gemini API error ${response.status}: ${detail.slice(0, 500)}`);
  }
  return response;
}

export type StreamWithGeminiResult = { text: string; finishReason?: string; functionCall?: GeminiFunctionCall };

/**
 * Streams a reply, calling `onDelta` with each new piece of text as it
 * arrives (never a "thought" part — same filtering as the non-streaming
 * path). Resolves with the full assembled text once the stream ends.
 */
export async function streamWithGemini(
  options: GenerateOptions,
  onDelta: (delta: string) => void,
  signal?: AbortSignal,
): Promise<StreamWithGeminiResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY non configurata sul backend (vedi server/README.md).');
  }
  const model = process.env.GEMINI_MODEL || 'gemini-3.6-flash';

  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts: [{ text: options.prompt }] }],
    generationConfig: {
      temperature: options.temperature ?? 0.6,
      maxOutputTokens: options.maxOutputTokens ?? 4096,
    },
  };
  if (options.systemInstruction) {
    body.systemInstruction = { parts: [{ text: options.systemInstruction }] };
  }
  if (options.tools) {
    body.tools = options.tools;
  }

  const response = await openStreamWithRetryAndFallback(model, body, apiKey, signal);
  if (!response.body) {
    throw new Error('Gemini API: risposta in streaming senza corpo.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let assembled = '';
  let finishReason: string | undefined;
  let functionCall: GeminiFunctionCall | undefined;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? ''; // last (possibly incomplete) line stays in the buffer

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;

        const payload = trimmed.slice('data:'.length).trim();
        if (!payload) continue;

        let chunk: StreamChunk;
        try {
          chunk = JSON.parse(payload) as StreamChunk;
        } catch {
          continue; // a malformed SSE frame is skipped, not fatal
        }

        if (chunk.promptFeedback?.blockReason) {
          throw new Error(`Gemini API: richiesta bloccata (${chunk.promptFeedback.blockReason}).`);
        }

        const candidate = chunk.candidates?.[0];
        finishReason = candidate?.finishReason ?? finishReason;

        const parts = candidate?.content?.parts?.filter((part) => part.thought !== true) ?? [];
        const text = parts.map((part) => part.text ?? '').join('');
        const partFunctionCall = parts.find((part) => part.functionCall)?.functionCall;
        if (partFunctionCall) {
          functionCall = partFunctionCall;
        }

        if (text) {
          assembled += text;
          onDelta(text);
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  if (finishReason === 'MAX_TOKENS') {
    console.warn(`Gemini: risposta troncata in streaming (MAX_TOKENS, modello ${model}).`);
  }
  if (!assembled && !functionCall) {
    throw new Error('Gemini API: risposta vuota.');
  }

  return { text: assembled, finishReason, functionCall };
}
