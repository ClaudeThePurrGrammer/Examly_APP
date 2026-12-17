import {
  apiErrorFor,
  errorMessageOf,
  networkError,
  OpenRouterError,
  timeoutError,
} from '@/features/openrouter/openrouter-errors';

export const OPENROUTER_CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions';

/**
 * OpenRouter's Free Models Router: it picks a free model at random for each request, falls back only to
 * other free models, and the reply's `model` says which one answered.
 */
export const FREE_ROUTER_MODEL = 'openrouter/free';

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };
export type FreeChatReply = { text: string; model: string };

type FetchInit = NonNullable<Parameters<typeof fetch>[1]>;

export type FreeChatOptions = {
  model?: string;
  fetchImpl?: typeof fetch;
  signal?: FetchInit['signal'];
};

type ChatBody = {
  model?: unknown;
  choices?: { message?: { content?: unknown } }[];
  error?: { code?: unknown };
};

/** True only for models that cost nothing: the free router, or an id with the `:free` suffix. */
export function isFreeModel(model: string): boolean {
  return model === FREE_ROUTER_MODEL || model.endsWith(':free');
}

/**
 * One question to a free model with the student's own key, sent straight from the phone. A model that is
 * not free is refused before any request is made.
 */
export async function sendFreeChat(
  apiKey: string,
  messages: ChatMessage[],
  { model = FREE_ROUTER_MODEL, fetchImpl = fetch, signal }: FreeChatOptions = {},
): Promise<FreeChatReply> {
  if (!isFreeModel(model)) {
    throw new OpenRouterError(
      'paid-model',
      `${model} non è gratuito: questa prova usa solo modelli gratuiti.`,
    );
  }
  let response: Awaited<ReturnType<typeof fetch>>;
  try {
    response = await fetchImpl(OPENROUTER_CHAT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'X-Title': 'Examly',
      },
      body: JSON.stringify({ model, messages }),
      signal,
    });
  } catch {
    throw signal?.aborted ? timeoutError() : networkError();
  }
  const body = (await response.json().catch(() => null)) as ChatBody | null;
  if (!response.ok) throw apiErrorFor(response.status, body);
  // Defensive: an `error` object in a 200 body is treated as a failure too.
  if (body?.error) throw apiErrorFor(typeof body.error.code === 'number' ? body.error.code : 200, body);
  const content = body?.choices?.[0]?.message?.content;
  const text = typeof content === 'string' ? content.trim() : '';
  if (!text) {
    throw new OpenRouterError(
      'unexpected',
      'Il modello ha risposto senza testo. Riprova.',
      response.status,
      errorMessageOf(body),
    );
  }
  return { text, model: typeof body?.model === 'string' ? body.model : model };
}
