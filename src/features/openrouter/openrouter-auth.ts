import { errorMessageOf, networkError, OpenRouterError } from '@/features/openrouter/openrouter-errors';

export const OPENROUTER_AUTH_URL = 'https://openrouter.ai/auth';
export const OPENROUTER_KEYS_URL = 'https://openrouter.ai/api/v1/auth/keys';

export type AuthUrlOptions = {
  challenge: string;
  /** Where OpenRouter sends the student back with `?code=`. Null: OpenRouter shows the code on its page. */
  callbackUrl: string | null;
  /** The name of the new key in the student's OpenRouter account. */
  keyLabel?: string;
};

function query(pairs: [string, string][]): string {
  return pairs.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&');
}

/**
 * The page where the student authorises Examly (https://openrouter.ai/docs/oauth). Without a return
 * address OpenRouter shows the code on screen; PKCE makes that code useless without our verifier. The
 * query is built by hand so it does not depend on React Native's URL polyfill.
 */
export function buildAuthUrl({ challenge, callbackUrl, keyLabel = 'Examly' }: AuthUrlOptions): string {
  const pairs: [string, string][] = callbackUrl ? [['callback_url', callbackUrl]] : [];
  pairs.push(['code_challenge', challenge], ['code_challenge_method', 'S256'], ['key_label', keyLabel]);
  return `${OPENROUTER_AUTH_URL}?${query(pairs)}`;
}

function safeDecode(value: string): string | null {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    return null;
  }
}

/** The `code` OpenRouter adds to the return address, or null. Works for exp://, examly:// and https. */
export function codeFromCallbackUrl(url: string): string | null {
  const start = url.indexOf('?');
  if (start < 0) return null;
  const end = url.indexOf('#', start);
  for (const part of url.slice(start + 1, end < 0 ? undefined : end).split('&')) {
    const equals = part.indexOf('=');
    if (equals < 0 || safeDecode(part.slice(0, equals)) !== 'code') continue;
    return safeDecode(part.slice(equals + 1))?.trim() || null;
  }
  return null;
}

/** What the student pasted: the bare code, `code=…`, or the whole address it came in. */
export function normalizePastedCode(input: string): string | null {
  const trimmed = input.trim().replace(/^["'«“]+|["'»”]+$/g, '').trim();
  if (!trimmed) return null;
  if (trimmed.includes('?')) return codeFromCallbackUrl(trimmed);
  const bare = trimmed.replace(/^code=/i, '');
  return bare && !/\s/.test(bare) ? bare : null;
}

/** Trades the single-use code (valid 10 minutes) for the student's own API key. */
export async function exchangeCodeForKey(
  code: string,
  verifier: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  let response: Awaited<ReturnType<typeof fetch>>;
  try {
    response = await fetchImpl(OPENROUTER_KEYS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
    });
  } catch {
    throw networkError();
  }
  const body: unknown = await response.json().catch(() => null);
  if (response.status === 403) {
    throw new OpenRouterError(
      'expired-code',
      'Codice non valido o scaduto: vale 10 minuti e una volta sola. Ricollega l’account.',
      403,
      errorMessageOf(body),
    );
  }
  if (!response.ok) {
    throw new OpenRouterError(
      'bad-code',
      `OpenRouter ha rifiutato il codice (errore ${response.status}). Ricollega l’account.`,
      response.status,
      errorMessageOf(body),
    );
  }
  const key = (body as { key?: unknown } | null)?.key;
  if (typeof key !== 'string' || !key) {
    throw new OpenRouterError(
      'unexpected',
      'OpenRouter non ha restituito la chiave. Riprova.',
      response.status,
    );
  }
  return key;
}
