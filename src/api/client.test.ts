import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ACCESS_DENIED_EVENT, apiFetchWithMeta, ApiError, AUTH_LOST_EVENT } from './client';
import { setTokens, getAccessToken, getRefreshToken } from './auth-tokens';

/**
 * Covers the Bearer/refresh behaviour added for Dakota (DRF + SimpleJWT):
 * tokens ride in the `Authorization` header, and an expired access token is
 * refreshed once and the original request replayed.
 *
 * The vitest env is `node`, so `document.cookie` is stubbed here rather than
 * pulling in jsdom for two keys. `auth-tokens` now persists to cookies, so the
 * jar has to honour the one attribute it depends on: an `expires` in the past
 * deletes the entry (that is how `clearTokens` works).
 */
const dispatchEvent = vi.fn();

function installCookieJar() {
  const jar = new Map<string, string>();
  vi.stubGlobal('document', {
    get cookie() {
      return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    },
    set cookie(raw: string) {
      const [pair, ...attrs] = raw.split(';').map((s) => s.trim());
      const eq = pair.indexOf('=');
      if (eq < 0) return;
      const name = pair.slice(0, eq);
      const expires = attrs.find((a) => a.toLowerCase().startsWith('expires='));
      if (expires && new Date(expires.slice('expires='.length)).getTime() <= Date.now()) {
        jar.delete(name);
        return;
      }
      jar.set(name, pair.slice(eq + 1));
    },
  });
  // Exercise the HTTPS branch, so the `Secure` attribute is on the writes.
  vi.stubGlobal('location', { protocol: 'https:' });
  dispatchEvent.mockClear();
  vi.stubGlobal('window', { dispatchEvent });
}

/** Build a `Response`-alike good enough for the client's `.text()` path. */
function jsonResponse(status: number, body: unknown): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: new Headers(),
    text: async () => JSON.stringify(body),
    json: async () => body,
  } as unknown as Response;
}

describe('apiFetchWithMeta — bearer auth', () => {
  beforeEach(() => installCookieJar());
  afterEach(() => vi.unstubAllGlobals());

  it('attaches the stored access token', async () => {
    setTokens('access-1', 'refresh-1');
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { ok: true }));
    vi.stubGlobal('fetch', fetchMock);

    await apiFetchWithMeta('/api/auth/me/');

    const headers = fetchMock.mock.calls[0][1].headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer access-1');
  });

  it('does NOT attach a token to login', async () => {
    setTokens('access-1', 'refresh-1');
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, {}));
    vi.stubGlobal('fetch', fetchMock);

    await apiFetchWithMeta('/api/auth/login/', { method: 'POST', body: {} });

    const headers = fetchMock.mock.calls[0][1].headers as Headers;
    expect(headers.get('Authorization')).toBeNull();
  });

  it('refreshes once on 401 and replays with the new token', async () => {
    setTokens('stale', 'refresh-1');
    const fetchMock = vi
      .fn()
      // 1. original call rejected
      .mockResolvedValueOnce(jsonResponse(401, { detail: 'expired' }))
      // 2. refresh succeeds, rotating both tokens
      .mockResolvedValueOnce(jsonResponse(200, { access: 'fresh', refresh: 'refresh-2' }))
      // 3. replay
      .mockResolvedValueOnce(jsonResponse(200, { id: 7 }));
    vi.stubGlobal('fetch', fetchMock);

    const { data } = await apiFetchWithMeta<{ id: number }>('/api/auth/me/');

    expect(data).toEqual({ id: 7 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][0]).toContain('/api/auth/refresh/');
    // The replay carries the rotated access token, and both are persisted.
    const replayHeaders = fetchMock.mock.calls[2][1].headers as Headers;
    expect(replayHeaders.get('Authorization')).toBe('Bearer fresh');
    expect(getAccessToken()).toBe('fresh');
    expect(getRefreshToken()).toBe('refresh-2');
  });

  it('keeps the stored refresh token when the server does not rotate it', async () => {
    setTokens('stale', 'refresh-1');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(401, { detail: 'expired' }))
      // SimpleJWT with ROTATE_REFRESH_TOKENS off answers `{access}` only.
      .mockResolvedValueOnce(jsonResponse(200, { access: 'fresh' }))
      .mockResolvedValueOnce(jsonResponse(200, { id: 7 }));
    vi.stubGlobal('fetch', fetchMock);

    const { data } = await apiFetchWithMeta<{ id: number }>('/api/auth/me/');

    expect(data).toEqual({ id: 7 });
    expect(getAccessToken()).toBe('fresh');
    expect(getRefreshToken()).toBe('refresh-1');
    expect(dispatchEvent).not.toHaveBeenCalled();
  });

  it('gives up, clears tokens and signals auth lost when the refresh is rejected', async () => {
    setTokens('stale', 'dead-refresh');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(401, { detail: 'expired' }))
      .mockResolvedValueOnce(jsonResponse(401, { detail: 'blacklisted' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetchWithMeta('/api/auth/me/')).rejects.toBeInstanceOf(ApiError);
    // No replay — the original 401 surfaces and the dead pair is dropped.
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(getAccessToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
    expect(dispatchEvent).toHaveBeenCalledWith(new Event(AUTH_LOST_EVENT));
  });

  it('does not renew an idle session: no refresh call, auth lost', async () => {
    setTokens('stale', 'refresh-1');
    // Last activity long past the idle limit (`lib/idle`).
    vi.stubGlobal('localStorage', { getItem: () => '1', setItem: () => undefined });
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(401, { detail: 'expired' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetchWithMeta('/api/auth/me/')).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getRefreshToken()).toBeNull();
    expect(dispatchEvent).toHaveBeenCalledWith(new Event(AUTH_LOST_EVENT));
  });

  it('uses the pair another tab rotated in when its own refresh is rejected', async () => {
    setTokens('stale', 'refresh-1');
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (String(url).includes('/api/auth/refresh/')) {
        // The other tab spent `refresh-1` first and wrote its new pair.
        setTokens('fresh', 'refresh-2');
        return Promise.resolve(jsonResponse(401, { detail: 'blacklisted' }));
      }
      const fresh = fetchMock.mock.calls.length > 1;
      return Promise.resolve(jsonResponse(fresh ? 200 : 401, { id: 1 }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const { data } = await apiFetchWithMeta<{ id: number }>('/api/auth/me/');
    expect(data).toEqual({ id: 1 });
    expect(getRefreshToken()).toBe('refresh-2');
    expect(dispatchEvent).not.toHaveBeenCalledWith(new Event(AUTH_LOST_EVENT));
  });

  it('signals auth lost when the replay with a fresh token still 401s', async () => {
    setTokens('stale', 'refresh-1');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(401, { detail: 'expired' }))
      .mockResolvedValueOnce(jsonResponse(200, { access: 'fresh' }))
      // Fresh token, still rejected — the account itself is no longer accepted.
      .mockResolvedValueOnce(jsonResponse(401, { detail: 'User is inactive' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetchWithMeta('/api/auth/me/')).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(getAccessToken()).toBeNull();
    expect(dispatchEvent).toHaveBeenCalledWith(new Event(AUTH_LOST_EVENT));
  });

  it('shares one refresh across concurrent 401s', async () => {
    setTokens('stale', 'refresh-1');
    const fetchMock = vi.fn((url: string, init: RequestInit) => {
      if (String(url).includes('/api/auth/refresh/')) {
        return Promise.resolve(jsonResponse(200, { access: 'fresh', refresh: 'refresh-2' }));
      }
      // Stale token → 401; the replayed request presents 'fresh' and succeeds.
      const auth = (init.headers as Headers).get('Authorization');
      return Promise.resolve(
        auth === 'Bearer fresh'
          ? jsonResponse(200, { ok: true })
          : jsonResponse(401, { detail: 'expired' }),
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const results = await Promise.all([
      apiFetchWithMeta('/api/a/'),
      apiFetchWithMeta('/api/b/'),
      apiFetchWithMeta('/api/c/'),
    ]);

    // All three recover...
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    // ...but three parallel 401s must not spend the single-use refresh token 3x.
    const refreshCalls = fetchMock.mock.calls.filter((c) =>
      String(c[0]).includes('/api/auth/refresh/'),
    );
    expect(refreshCalls).toHaveLength(1);
  });
});

describe('apiFetchWithMeta — access denied', () => {
  beforeEach(() => installCookieJar());
  afterEach(() => vi.unstubAllGlobals());

  /** A 403 as the role check sends it: with the permission-version header. */
  function denied(withHeader = true): Response {
    const response = jsonResponse(403, { detail: 'You do not have permission to perform this action.' });
    if (withHeader) response.headers.set('X-Permissions-Version', '9f3a1c2e');
    return response;
  }

  const sent = () => dispatchEvent.mock.calls.map(([event]) => (event as Event).type);

  it('announces a refused action, for the centred dialog', async () => {
    setTokens('access-1', 'refresh-1');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(denied()));

    await expect(apiFetchWithMeta('/api/leads/1/reject/', { method: 'POST' })).rejects.toBeInstanceOf(ApiError);

    expect(sent()).toContain(ACCESS_DENIED_EVENT);
  });

  it('stays quiet for a refused read — the page guard covers those', async () => {
    setTokens('access-1', 'refresh-1');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(denied()));

    await expect(apiFetchWithMeta('/api/leads/')).rejects.toBeInstanceOf(ApiError);

    expect(sent()).not.toContain(ACCESS_DENIED_EVENT);
  });

  it('stays quiet for a 403 that is not the role check', async () => {
    setTokens('access-1', 'refresh-1');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(denied(false)));

    await expect(apiFetchWithMeta('/api/leads/1/reject/', { method: 'POST' })).rejects.toBeInstanceOf(ApiError);

    expect(sent()).not.toContain(ACCESS_DENIED_EVENT);
  });
});
