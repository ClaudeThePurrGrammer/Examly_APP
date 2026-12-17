import { loadOpenRouterKey } from '@/features/openrouter/openrouter-key-store';
import { supabase } from '@/services/supabase';

/**
 * The backend reads identity and plan from the Supabase access token, never
 * from the request body. Anonymous callers (no session) are still served, with
 * lower limits, so a missing session is not an error here.
 */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  try {
    const { data } = (await supabase?.auth.getSession()) ?? {};
    const token = data?.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    // Offline or storage failure must not block the request: go anonymous.
    return {};
  }
}

/** Forces a token refresh, then returns fresh headers ({} if it failed). */
async function refreshAuthHeaders(): Promise<Record<string, string>> {
  try {
    await supabase?.auth.refreshSession();
  } catch {
    // Falls through: getAuthHeaders returns whatever session is left.
  }
  return getAuthHeaders();
}

/**
 * The header the backend reads the student's own OpenRouter key from (server/lib/ai-guard.ts). It is
 * added only here, to requests for Examly's AI backend; the backend uses it for that request and keeps
 * nothing.
 */
export const OPENROUTER_KEY_HEADER = 'X-OpenRouter-Key';

async function withOpenRouterKey(headers: Record<string, string>): Promise<Record<string, string>> {
  const key = await loadOpenRouterKey();
  return key ? { ...headers, [OPENROUTER_KEY_HEADER]: key } : headers;
}

/** An error from the AI backend whose `message` is already Italian and safe to show as is. */
export class AiAuthError extends Error {}

/** What the student reads for the codes the backend explains a failure with (server/lib/ai-guard.ts). */
const CODE_MESSAGES: Record<string, string> = {
  openrouter_key_missing: "Collega il tuo account OpenRouter per usare l'AI: Impostazioni → AI gratuita.",
  openrouter_key_invalid: "La chiave OpenRouter non funziona più: ricollega l'account in Impostazioni → AI gratuita.",
  openrouter_daily_limit: 'Hai usato tutte le richieste gratuite di oggi del tuo account OpenRouter. Riprova domani.',
  openrouter_no_credit:
    'OpenRouter ha bloccato la richiesta per il credito del tuo account: controlla il saldo su openrouter.ai.',
  openrouter_privacy: 'Nessun modello gratuito è compatibile con le impostazioni privacy del tuo account OpenRouter.',
  ai_busy: 'I modelli gratuiti sono molto richiesti in questo momento. Riprova tra poco.',
  ai_timeout: 'Il modello non ha risposto in tempo. Riprova.',
  ai_empty: 'Il modello non ha dato una risposta valida. Riprova.',
};

/** Italian message for the backend's codes and for its 401/429; null for anything else. */
export function aiErrorMessage(status: number, code?: string | null): string | null {
  if (code && CODE_MESSAGES[code]) return CODE_MESSAGES[code];
  if (status === 401) return 'Accedi per usare Aurey.';
  if (status === 429) {
    return code === 'daily_quota'
      ? 'Hai raggiunto il limite giornaliero di Aurey. Riprova domani.'
      : 'Hai raggiunto il limite di richieste. Riprova tra poco.';
  }
  return null;
}

function codeOf(text: string): string | null {
  try {
    const parsed = JSON.parse(text) as { code?: unknown; error?: { code?: unknown } };
    const code = parsed.code ?? parsed.error?.code;
    return typeof code === 'string' ? code : null;
  } catch {
    return null;
  }
}

/** Statuses the backend uses, besides 401/429, for an OpenRouter failure it explains with a code. */
const EXPLAINED_STATUSES = new Set([402, 409, 502, 503, 504]);

/**
 * Runs `send` with the auth headers and the student's OpenRouter key. A 401 `auth_invalid` (expired
 * token) is retried exactly once with a refreshed token; 401/429, and the other failures the backend
 * explains with a known code, become Italian errors. Any other response goes back to the caller.
 */
export async function fetchWithAuth(send: (authHeaders: Record<string, string>) => Promise<Response>) {
  let response = await send(await withOpenRouterKey(await getAuthHeaders()));
  let refreshed = false;

  while (response.status === 401 || response.status === 429) {
    const code = codeOf(await response.text().catch(() => ''));
    if (response.status === 401 && code === 'auth_invalid' && !refreshed) {
      refreshed = true;
      response = await send(await withOpenRouterKey(await refreshAuthHeaders()));
      continue;
    }
    const message = aiErrorMessage(response.status, code);
    throw message ? new AiAuthError(message) : new Error(`Backend AI (${response.status})`);
  }

  if (EXPLAINED_STATUSES.has(response.status)) {
    // Reading the body uses it up, so the caller gets an identical copy to read again.
    const text = await response.text().catch(() => '');
    const code = codeOf(text);
    const message = code ? CODE_MESSAGES[code] : undefined;
    if (message) throw new AiAuthError(message);
    return new Response(text, { status: response.status, statusText: response.statusText });
  }
  return response;
}
