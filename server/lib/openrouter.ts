/**
 * Thin REST client for OpenRouter (https://openrouter.ai/docs) — no SDK, just `fetch`. Every AI
 * feature of Examly goes through it.
 *
 * Each request carries the student's OWN OpenRouter key, which the app sends in the X-OpenRouter-Key
 * header (see ai-guard.ts): this server never stores it and never writes it to a log. Only free models
 * (`:free` ids and the Free Models Router) and the free PDF parser are ever requested.
 *
 * Docs used: chat completions, model fallbacks (`models`), structured outputs (`response_format`,
 * `provider.require_parameters`), tool calling, image and PDF inputs (`file-parser` plugin), streaming.
 */

export const OPENROUTER_CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions';

/** Picks a free model at random for each request and falls back only to other free models. */
export const FREE_ROUTER_MODEL = 'openrouter/free';

/** OpenRouter's free PDF parser (text layer only, no OCR). `pdf-text` is its deprecated old name. */
export const FREE_PDF_ENGINE = 'cloudflare-ai';

/** Gemini's schema dialect (UPPERCASE types) or standard JSON Schema: both are accepted. */
export type JsonSchema = Record<string, unknown>;

/** A file sent next to the prompt, as base64 without the `data:` prefix. */
export type Attachment = { mimeType: string; data: string };

export type GenerateOptions = {
  /** The student's own OpenRouter key. Never logged. */
  apiKey: string;
  systemInstruction?: string;
  prompt: string;
  /** When set, the model is asked for JSON matching this shape (validated again by the caller). */
  responseSchema?: JsonSchema;
  temperature?: number;
  maxOutputTokens?: number;
  signal?: AbortSignal;
  /** Aurey's tools, in the Gemini `functionDeclarations` shape of lib/aurey/actions.ts. */
  tools?: unknown[];
  attachments?: Attachment[];
  /**
   * `chat` (default): Aurey and the other conversational answers, on OPENROUTER_FREE_MODELS.
   * `service`: the "AI di servizio" that builds plans, splits material and writes quizzes, on
   * OPENROUTER_SERVICE_MODELS — models picked for reliable structured output, kept separate so
   * tuning one list never changes the other.
   */
  purpose?: ModelPurpose;
};

export type ModelPurpose = 'chat' | 'service';

/** One function call the model chose to make instead of (or alongside) plain text. */
export type FunctionCall = { name: string; args: Record<string, unknown> };
export type ToolAwareResult = { text: string; functionCall?: FunctionCall };
export type StreamResult = { text: string; finishReason?: string; functionCall?: FunctionCall };

export type AIErrorCode =
  | 'key_invalid'
  | 'no_credit'
  | 'daily_limit'
  | 'rate_limited'
  | 'busy'
  | 'privacy'
  | 'blocked'
  | 'timeout'
  | 'bad_request'
  | 'empty'
  | 'unavailable';

/**
 * A failure talking to OpenRouter. `message` is for the server log only (it may hold OpenRouter's own
 * words, never the key); what the student reads is chosen from `code` in ai-guard.ts.
 */
export class AIError extends Error {
  readonly code: AIErrorCode;
  readonly upstreamStatus: number | null;

  constructor(code: AIErrorCode, message: string, upstreamStatus: number | null = null) {
    super(message);
    this.name = 'AIError';
    this.code = code;
    this.upstreamStatus = upstreamStatus;
  }
}

// --- Models -----------------------------------------------------------------------------------

export function isFreeModel(model: string): boolean {
  return model === FREE_ROUTER_MODEL || model.endsWith(':free');
}

/**
 * The models tried for each request, in order: OPENROUTER_FREE_MODELS (comma-separated `:free` ids,
 * optional), then always the Free Models Router as the floor. Anything that is not free is dropped, so a
 * typo in the configuration cannot make a request billable.
 */
export function freeModels(purpose: ModelPurpose = 'chat'): string[] {
  const variable = purpose === 'service' ? 'OPENROUTER_SERVICE_MODELS' : 'OPENROUTER_FREE_MODELS';
  const configured = (process.env[variable] ?? '')
    .split(',')
    .map((model) => model.trim())
    .filter(Boolean);
  const free = configured.filter(isFreeModel);
  if (free.length !== configured.length) {
    console.warn(`[ai] ${variable}: ignorati i modelli non gratuiti.`);
  }
  return [...new Set([...free, FREE_ROUTER_MODEL])];
}

// --- Request shape ----------------------------------------------------------------------------

const TYPE_NAMES: Record<string, string> = {
  STRING: 'string',
  NUMBER: 'number',
  INTEGER: 'integer',
  BOOLEAN: 'boolean',
  ARRAY: 'array',
  OBJECT: 'object',
  NULL: 'null',
};

const NESTED_SCHEMA_KEYS = new Set(['items', 'anyOf', 'oneOf', 'allOf', 'not', 'additionalProperties']);

/** Gemini's schema dialect (UPPERCASE types, `nullable`) → standard JSON Schema, which OpenRouter expects. */
export function toJsonSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(toJsonSchema);
  if (!schema || typeof schema !== 'object') return schema;
  const source = schema as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    if (key === 'nullable' || key === 'propertyOrdering') continue;
    if (key === 'type' && typeof value === 'string') {
      out.type = TYPE_NAMES[value.toUpperCase()] ?? value.toLowerCase();
    } else if (key === 'properties' && value && typeof value === 'object' && !Array.isArray(value)) {
      out.properties = Object.fromEntries(
        Object.entries(value as Record<string, unknown>).map(([name, sub]) => [name, toJsonSchema(sub)]),
      );
    } else if (NESTED_SCHEMA_KEYS.has(key)) {
      out[key] = toJsonSchema(value);
    } else {
      out[key] = value;
    }
  }
  if (source.nullable === true && typeof out.type === 'string') out.type = [out.type, 'null'];
  return out;
}

type FunctionDeclaration = { name?: unknown; description?: unknown; parameters?: unknown };

/** Aurey's Gemini `functionDeclarations` → OpenAI-style `tools`, the shape OpenRouter expects. */
export function toOpenAITools(tools: unknown[]) {
  return tools.flatMap((group) => {
    const declarations = (group as { functionDeclarations?: FunctionDeclaration[] } | null)
      ?.functionDeclarations;
    return (Array.isArray(declarations) ? declarations : [])
      .filter((declaration) => typeof declaration.name === 'string' && declaration.name)
      .map((declaration) => ({
        type: 'function' as const,
        function: {
          name: declaration.name as string,
          ...(typeof declaration.description === 'string' ? { description: declaration.description } : {}),
          parameters: toJsonSchema(declaration.parameters ?? { type: 'OBJECT', properties: {} }),
        },
      }));
  });
}

type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }
  | { type: 'file'; file: { filename: string; file_data: string } };

function attachmentPart(attachment: Attachment): ContentPart {
  const dataUrl = `data:${attachment.mimeType};base64,${attachment.data}`;
  if (attachment.mimeType === 'application/pdf') {
    return { type: 'file', file: { filename: 'materiale.pdf', file_data: dataUrl } };
  }
  return { type: 'image_url', image_url: { url: dataUrl } };
}

/** The exact JSON sent to OpenRouter. Exported for the tests. */
export function buildRequestBody(options: GenerateOptions, stream: boolean): Record<string, unknown> {
  const models = freeModels(options.purpose);
  const attachments = options.attachments ?? [];
  const messages: { role: 'system' | 'user'; content: string | ContentPart[] }[] = [];
  if (options.systemInstruction) messages.push({ role: 'system', content: options.systemInstruction });
  messages.push({
    role: 'user',
    content: attachments.length
      ? [...attachments.map(attachmentPart), { type: 'text', text: options.prompt }]
      : options.prompt,
  });

  const body: Record<string, unknown> = {
    ...(models.length > 1 ? { models } : { model: models[0] }),
    messages,
    temperature: options.temperature ?? 0.6,
    max_tokens: options.maxOutputTokens ?? 4096,
  };
  if (options.responseSchema) {
    body.response_format = {
      type: 'json_schema',
      json_schema: { name: 'risposta', strict: false, schema: toJsonSchema(options.responseSchema) },
    };
  }
  const tools = options.tools?.length ? toOpenAITools(options.tools) : [];
  if (tools.length) body.tools = tools;
  // Only endpoints that support JSON output / tools may answer, instead of ones that would ignore them.
  if (options.responseSchema || tools.length) body.provider = { require_parameters: true };
  if (attachments.some((attachment) => attachment.mimeType === 'application/pdf')) {
    // Without an explicit engine OpenRouter may fall back to its paid OCR parser.
    body.plugins = [{ id: 'file-parser', pdf: { engine: FREE_PDF_ENGINE } }];
  }
  if (stream) body.stream = true;
  return body;
}

// --- Errors -----------------------------------------------------------------------------------

type ErrorBody = {
  error?: {
    code?: unknown;
    message?: unknown;
    metadata?: { limit_source?: unknown; provider_code?: unknown; provider_name?: unknown } | null;
  };
};

function errorMessageOf(body: unknown): string {
  const message = (body as ErrorBody | null)?.error?.message;
  return typeof message === 'string' && message.trim() ? message.trim().slice(0, 300) : '';
}

function present(value: unknown): boolean {
  return typeof value === 'number' || (typeof value === 'string' && value.trim() !== '');
}

const PER_DAY = /per[_-]?day|daily/i;

/** Whose limit a 429 is: the provider serving the model, or the account's free allowance (day or minute). */
function rateLimitCode(body: unknown, message: string): AIErrorCode {
  const metadata = (body as ErrorBody | null)?.error?.metadata;
  const source = typeof metadata?.limit_source === 'string' ? metadata.limit_source : '';
  if (/^upstream/i.test(source) || present(metadata?.provider_code) || present(metadata?.provider_name)) {
    return 'busy';
  }
  return PER_DAY.test(source) || PER_DAY.test(message) ? 'daily_limit' : 'rate_limited';
}

/** An OpenRouter status code and error body, as an AIError. Exported for the tests. */
export function errorFor(status: number, body: unknown): AIError {
  const message = errorMessageOf(body);
  const detail = `OpenRouter ${status}${message ? `: ${message}` : ''}`;
  switch (status) {
    case 400:
      return new AIError('bad_request', detail, status);
    case 401:
      return new AIError('key_invalid', detail, status);
    case 402:
      return new AIError('no_credit', detail, status);
    case 403:
      return new AIError('blocked', detail, status);
    case 404:
      // "No endpoints found matching your data policy": the student's privacy settings exclude every
      // free endpoint that could serve this request.
      return new AIError(/data policy|privacy/i.test(message) ? 'privacy' : 'unavailable', detail, status);
    case 408:
      return new AIError('timeout', detail, status);
    case 429:
      return new AIError(rateLimitCode(body, message), detail, status);
    case 502:
    case 503:
      return new AIError('busy', detail, status);
    default:
      return new AIError('unavailable', detail, status);
  }
}

// --- Transport --------------------------------------------------------------------------------

/** One retry on a busy provider; OpenRouter itself already fails over between free models. */
const RETRY_DELAYS_MS = [1000];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function call(body: Record<string, unknown>, apiKey: string, signal?: AbortSignal) {
  return fetch(OPENROUTER_CHAT_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'X-Title': 'Examly',
    },
    body: JSON.stringify(body),
    signal,
  });
}

/** Sends the request, retrying once on a busy provider. Resolves with a 2xx response only. */
async function open(body: Record<string, unknown>, apiKey: string, signal?: AbortSignal): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    let response: Response;
    try {
      response = await call(body, apiKey, signal);
    } catch (error) {
      if (signal?.aborted) throw new AIError('timeout', 'OpenRouter: tempo scaduto.');
      throw new AIError('unavailable', `OpenRouter non raggiungibile: ${(error as Error).message}`);
    }
    if (response.ok) return response;
    const failure = errorFor(response.status, await response.json().catch(() => null));
    if (failure.code !== 'busy' || attempt >= RETRY_DELAYS_MS.length || signal?.aborted) throw failure;
    await sleep(RETRY_DELAYS_MS[attempt]);
  }
}

type ToolCallPart = { index?: number; function?: { name?: unknown; arguments?: unknown } };
type ChatResponse = ErrorBody & {
  model?: unknown;
  choices?: { message?: { content?: unknown; tool_calls?: ToolCallPart[] }; finish_reason?: unknown }[];
};

/** OpenRouter can also report a failure inside a 200 body; it is treated like the matching status. */
function failureInBody(data: ErrorBody | null): AIError | null {
  if (!data?.error) return null;
  return errorFor(typeof data.error.code === 'number' ? data.error.code : 502, data);
}

function toFunctionCall(name: unknown, args: unknown): FunctionCall | undefined {
  if (typeof name !== 'string' || !name) return undefined;
  let parsed: unknown = {};
  if (typeof args === 'string' && args.trim()) {
    try {
      parsed = JSON.parse(args);
    } catch {
      return undefined;
    }
  } else if (args && typeof args === 'object') {
    parsed = args;
  }
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
    ? { name, args: parsed as Record<string, unknown> }
    : undefined;
}

async function complete(options: GenerateOptions): Promise<{ data: ChatResponse; text: string }> {
  const response = await open(buildRequestBody(options, false), options.apiKey, options.signal);
  const data = (await response.json().catch(() => null)) as ChatResponse | null;
  const failure = failureInBody(data);
  if (failure) throw failure;
  const choice = data?.choices?.[0];
  if (choice?.finish_reason === 'length') {
    console.warn(`[ai] risposta troncata (modello ${String(data?.model ?? '?')}).`);
  }
  const content = choice?.message?.content;
  return { data: data ?? {}, text: typeof content === 'string' ? content : '' };
}

export async function generateText(options: GenerateOptions): Promise<string> {
  const { text } = await complete(options);
  if (!text.trim()) throw new AIError('empty', 'OpenRouter: risposta vuota.');
  return text;
}

/** Same request, for a call with tools attached: the model may answer with a function call. */
export async function generateWithTools(options: GenerateOptions): Promise<ToolAwareResult> {
  const { data, text } = await complete(options);
  const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
  const functionCall = toFunctionCall(toolCall?.function?.name, toolCall?.function?.arguments);
  if (!text.trim() && !functionCall) throw new AIError('empty', 'OpenRouter: risposta vuota.');
  return { text, functionCall };
}

/** Parses the model's JSON output defensively — models sometimes wrap JSON in ```fences``` anyway. */
export function parseJSONResponse<T>(text: string): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    const match = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (match) return JSON.parse(match[1]) as T;
    throw new AIError('empty', 'OpenRouter: la risposta non è JSON valido.');
  }
}

// --- Streaming (Aurey) ------------------------------------------------------------------------

type StreamChunk = ErrorBody & {
  choices?: { delta?: { content?: unknown; tool_calls?: ToolCallPart[] }; finish_reason?: unknown }[];
};

/**
 * Streams a reply (server-sent events), calling `onDelta` with each new piece of text. Retries happen only
 * before the first byte; once the stream runs, a failure ends it with an AIError.
 */
export async function streamText(
  options: GenerateOptions,
  onDelta: (delta: string) => void,
  signal?: AbortSignal,
): Promise<StreamResult> {
  const response = await open(buildRequestBody(options, true), options.apiKey, signal ?? options.signal);
  if (!response.body) throw new AIError('unavailable', 'OpenRouter: risposta in streaming senza corpo.');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const toolCalls = new Map<number, { name: string; args: string }>();
  let buffer = '';
  let assembled = '';
  let finishReason: string | undefined;

  const handle = (payload: string): boolean => {
    if (payload === '[DONE]') return true;
    let chunk: StreamChunk;
    try {
      chunk = JSON.parse(payload) as StreamChunk;
    } catch {
      return false; // a malformed frame is skipped, not fatal
    }
    const failure = failureInBody(chunk);
    if (failure) throw failure;
    const choice = chunk.choices?.[0];
    if (typeof choice?.finish_reason === 'string') finishReason = choice.finish_reason;
    const delta = choice?.delta;
    if (typeof delta?.content === 'string' && delta.content) {
      assembled += delta.content;
      onDelta(delta.content);
    }
    for (const part of delta?.tool_calls ?? []) {
      const index = typeof part.index === 'number' ? part.index : 0;
      const current = toolCalls.get(index) ?? { name: '', args: '' };
      if (typeof part.function?.name === 'string') current.name += part.function.name;
      if (typeof part.function?.arguments === 'string') current.args += part.function.arguments;
      toolCalls.set(index, current);
    }
    return false;
  };

  try {
    let done = false;
    while (!done) {
      const read = await reader.read();
      if (read.done) break;
      buffer += decoder.decode(read.value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? ''; // the last, possibly incomplete line stays in the buffer
      for (const line of lines) {
        const trimmed = line.trim();
        // Lines starting with ":" are OpenRouter's keep-alive comments.
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice('data:'.length).trim();
        if (payload && handle(payload)) {
          done = true;
          break;
        }
      }
    }
  } catch (error) {
    if (error instanceof AIError) throw error;
    if (signal?.aborted || options.signal?.aborted)
      throw new AIError('timeout', 'OpenRouter: tempo scaduto.');
    throw new AIError('unavailable', `OpenRouter: streaming interrotto: ${(error as Error).message}`);
  } finally {
    reader.releaseLock();
  }

  if (finishReason === 'error') throw new AIError('unavailable', 'OpenRouter: errore durante lo streaming.');
  if (finishReason === 'length') console.warn('[ai] risposta troncata in streaming.');
  const firstCall = [...toolCalls.entries()].sort(([a], [b]) => a - b)[0]?.[1];
  const functionCall = firstCall ? toFunctionCall(firstCall.name, firstCall.args) : undefined;
  if (!assembled.trim() && !functionCall) throw new AIError('empty', 'OpenRouter: risposta vuota.');
  return { text: assembled, finishReason, functionCall };
}
