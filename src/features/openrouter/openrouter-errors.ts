export type OpenRouterErrorKind =
  | 'network'
  | 'timeout'
  | 'expired-code'
  | 'bad-code'
  | 'invalid-key'
  | 'no-credit'
  | 'daily-limit'
  | 'rate-limited'
  | 'provider-busy'
  | 'no-endpoint'
  | 'blocked'
  | 'server'
  | 'paid-model'
  | 'unexpected';

/** An OpenRouter failure: a message the student can act on, and OpenRouter's own words in `detail`. */
export class OpenRouterError extends Error {
  readonly kind: OpenRouterErrorKind;
  readonly status: number | null;
  readonly detail: string | null;

  constructor(
    kind: OpenRouterErrorKind,
    message: string,
    status: number | null = null,
    detail: string | null = null,
  ) {
    super(message);
    this.name = 'OpenRouterError';
    this.kind = kind;
    this.status = status;
    this.detail = detail;
  }
}

/** The request never reached OpenRouter: no connection, or the address could not be reached. */
export function networkError(): OpenRouterError {
  return new OpenRouterError(
    'network',
    'OpenRouter non è raggiungibile: controlla la connessione e riprova.',
  );
}

/** Our own time limit ran out before OpenRouter answered. */
export function timeoutError(): OpenRouterError {
  return new OpenRouterError('timeout', 'OpenRouter non ha risposto in tempo. Riprova.');
}

type ErrorMetadata = { limit_source?: unknown; provider_code?: unknown; provider_name?: unknown };
type ErrorBody = { error?: { message?: unknown; metadata?: ErrorMetadata | null } };

const errorOf = (body: unknown) => (body as ErrorBody | null)?.error;

/** OpenRouter's own error text (`{ error: { message } }`), when there is one. */
export function errorMessageOf(body: unknown): string | null {
  const message = errorOf(body)?.message;
  return typeof message === 'string' && message.trim() ? message.trim() : null;
}

function present(value: unknown): boolean {
  return typeof value === 'number' || (typeof value === 'string' && value.trim() !== '');
}

type RateLimitKind = 'provider-busy' | 'daily-limit' | 'rate-limited';

const RATE_LIMIT_MESSAGES: Record<RateLimitKind, string> = {
  'provider-busy': 'Il fornitore del modello gratuito è sovraccarico. Riprova tra poco.',
  'daily-limit': 'Hai usato tutte le richieste gratuite di oggi: il conteggio riparte domani (giorno UTC).',
  'rate-limited': 'Troppe richieste in un minuto: aspetta un minuto e riprova.',
};

const PER_DAY = /per[_-]?day|daily/i;

/**
 * Whose limit a 429 is: the provider serving the model (`limit_source` "upstream_…", or a
 * `provider_code`), or the account's own free allowance, per day or per minute.
 */
function rateLimitKind(body: unknown, detail: string | null): RateLimitKind {
  const metadata = errorOf(body)?.metadata;
  const source = typeof metadata?.limit_source === 'string' ? metadata.limit_source : '';
  if (/^upstream/i.test(source) || present(metadata?.provider_code) || present(metadata?.provider_name)) {
    return 'provider-busy';
  }
  return PER_DAY.test(source) || PER_DAY.test(detail ?? '') ? 'daily-limit' : 'rate-limited';
}

/** An OpenRouter status code and error body, as a message the student can act on. */
export function apiErrorFor(status: number, body: unknown): OpenRouterError {
  const detail = errorMessageOf(body);
  const fail = (kind: OpenRouterErrorKind, message: string) =>
    new OpenRouterError(kind, message, status, detail);
  switch (status) {
    case 401:
      return fail('invalid-key', 'La chiave non funziona più (forse revocata). Ricollega l’account.');
    case 402:
      return fail('no-credit', 'OpenRouter blocca la richiesta per il credito dell’account (errore 402).');
    case 403:
      return fail('blocked', 'OpenRouter ha rifiutato la richiesta (errore 403).');
    case 404:
      return fail(
        'no-endpoint',
        'Nessun modello gratuito disponibile con le impostazioni privacy del tuo account OpenRouter.',
      );
    case 408:
      return fail('timeout', 'Il modello non ha risposto in tempo. Riprova.');
    case 429: {
      const kind = rateLimitKind(body, detail);
      return fail(kind, RATE_LIMIT_MESSAGES[kind]);
    }
    default:
      return status >= 500
        ? fail('server', `OpenRouter ha un problema (errore ${status}). Riprova tra poco.`)
        : fail('unexpected', `Risposta inattesa da OpenRouter (errore ${status}).`);
  }
}
