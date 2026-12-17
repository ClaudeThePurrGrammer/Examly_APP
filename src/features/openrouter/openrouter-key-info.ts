import { apiErrorFor, networkError } from '@/features/openrouter/openrouter-errors';

export const OPENROUTER_KEY_INFO_URL = 'https://openrouter.ai/api/v1/key';

export type FreeRequestsToday = { used: number; limit: number; remaining: number };

type Counter = { used?: unknown; limit?: unknown; remaining?: unknown };
type KeyBody = { data?: { free_model_daily_requests?: Counter | null } };

const count = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/**
 * The account's free-model requests in the current UTC day, from `GET /api/v1/key`
 * (`data.free_model_daily_requests`). Null when OpenRouter does not report the counter.
 */
export async function fetchFreeRequestsToday(
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<FreeRequestsToday | null> {
  let response: Awaited<ReturnType<typeof fetch>>;
  try {
    response = await fetchImpl(OPENROUTER_KEY_INFO_URL, { headers: { Authorization: `Bearer ${apiKey}` } });
  } catch {
    throw networkError();
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw apiErrorFor(response.status, body);
  const counter = (body as KeyBody | null)?.data?.free_model_daily_requests;
  const used = count(counter?.used);
  const limit = count(counter?.limit);
  const remaining = count(counter?.remaining);
  return used === null || limit === null || remaining === null ? null : { used, limit, remaining };
}
