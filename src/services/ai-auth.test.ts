const mockGetSession = jest.fn();
const mockRefreshSession = jest.fn();
const mockLoadKey = jest.fn<Promise<string | null>, []>();

jest.mock('@/features/openrouter/openrouter-key-store', () => ({
  loadOpenRouterKey: () => mockLoadKey(),
}));

jest.mock('@/services/supabase', () => ({
  supabase: {
    auth: {
      getSession: (...a: unknown[]) => mockGetSession(...a),
      refreshSession: (...a: unknown[]) => mockRefreshSession(...a),
    },
  },
}));

import { AiAuthError, aiErrorMessage, fetchWithAuth, getAuthHeaders } from '@/services/ai-auth';

const res = (status: number, body: unknown = {}) =>
  ({ status, ok: status < 400, text: async () => JSON.stringify(body) }) as unknown as Response;

beforeEach(() => {
  mockGetSession.mockReset();
  mockRefreshSession.mockReset();
  mockLoadKey.mockReset();
  mockLoadKey.mockResolvedValue(null);
});

describe('getAuthHeaders', () => {
  it('returns a bearer header with a session', async () => {
    mockGetSession.mockResolvedValue({ data: { session: { access_token: 'tok' } } });
    expect(await getAuthHeaders()).toEqual({ Authorization: 'Bearer tok' });
  });

  it('returns {} without a session', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });
    expect(await getAuthHeaders()).toEqual({});
  });

  it('returns {} when getSession throws', async () => {
    mockGetSession.mockRejectedValue(new Error('boom'));
    expect(await getAuthHeaders()).toEqual({});
  });
});

describe('aiErrorMessage', () => {
  it('maps codes to Italian messages', () => {
    expect(aiErrorMessage(401, 'auth_required')).toBe('Accedi per usare Aurey.');
    expect(aiErrorMessage(429, 'daily_quota')).toMatch(/domani/);
    expect(aiErrorMessage(429, 'rate_limited')).toMatch(/tra poco/);
    expect(aiErrorMessage(500)).toBeNull();
    expect(aiErrorMessage(401, 'openrouter_key_missing')).toMatch(/Collega il tuo account OpenRouter/);
    expect(aiErrorMessage(503, 'ai_busy')).toMatch(/riprova tra poco/i);
  });
});

describe('fetchWithAuth', () => {
  it('retries once after refresh on auth_invalid', async () => {
    mockGetSession
      .mockResolvedValueOnce({ data: { session: { access_token: 'old' } } })
      .mockResolvedValueOnce({ data: { session: { access_token: 'new' } } });
    const send = jest
      .fn()
      .mockResolvedValueOnce(res(401, { code: 'auth_invalid' }))
      .mockResolvedValueOnce(res(200));
    const out = await fetchWithAuth(send);
    expect(out.status).toBe(200);
    expect(mockRefreshSession).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenLastCalledWith({ Authorization: 'Bearer new' });
  });

  it('does not retry twice', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });
    const send = jest.fn().mockResolvedValue(res(401, { code: 'auth_invalid' }));
    await expect(fetchWithAuth(send)).rejects.toThrow('Accedi per usare Aurey.');
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('throws Italian error on 429 and passes other statuses through', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });
    await expect(fetchWithAuth(async () => res(429, { code: 'daily_quota' }))).rejects.toThrow(/domani/);
    expect((await fetchWithAuth(async () => res(500))).status).toBe(500);
  });
});

describe("the student's OpenRouter key", () => {
  it('travels in X-OpenRouter-Key with every AI request, the refreshed retry included', async () => {
    mockGetSession.mockResolvedValue({ data: { session: { access_token: 'tok' } } });
    mockLoadKey.mockResolvedValue('sk-or-v1-abc');
    const send = jest
      .fn()
      .mockResolvedValueOnce(res(401, { code: 'auth_invalid' }))
      .mockResolvedValueOnce(res(200));
    await fetchWithAuth(send);
    const expected = { Authorization: 'Bearer tok', 'X-OpenRouter-Key': 'sk-or-v1-abc' };
    expect(send).toHaveBeenNthCalledWith(1, expected);
    expect(send).toHaveBeenNthCalledWith(2, expected);
  });

  it('is left out when no account is linked', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });
    const send = jest.fn().mockResolvedValue(res(200));
    await fetchWithAuth(send);
    expect(send).toHaveBeenCalledWith({});
  });
});

describe('OpenRouter failures the backend explains with a code', () => {
  beforeEach(() => mockGetSession.mockResolvedValue({ data: { session: null } }));

  it('become Italian errors the student can act on', async () => {
    const failWith = (status: number, code: string) => fetchWithAuth(async () => res(status, { code }));
    await expect(failWith(401, 'openrouter_key_missing')).rejects.toThrow(/Collega il tuo account OpenRouter/);
    await expect(failWith(401, 'openrouter_key_invalid')).rejects.toThrow(/ricollega/);
    await expect(failWith(429, 'openrouter_daily_limit')).rejects.toThrow(/richieste gratuite/);
    await expect(failWith(409, 'openrouter_privacy')).rejects.toThrow(/privacy/);
    await expect(failWith(503, 'ai_busy')).rejects.toThrow(AiAuthError);
  });

  it('without a known code, the caller still gets a response it can read', async () => {
    const out = await fetchWithAuth(async () => res(503, { error: 'Il servizio AI non è disponibile' }));
    expect(out.status).toBe(503);
    expect(await out.text()).toContain('non è disponibile');
  });
});
