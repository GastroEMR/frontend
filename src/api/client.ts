/**
 * Central `fetch` wrapper for the Dakota provider portal. It:
 *  - prepends `VITE_API_BASE_URL` to relative paths
 *  - attaches `Authorization: Bearer <access>` from `./auth-tokens`
 *  - transparently refreshes an expired access token once on a 401 and replays
 *    the original request
 *
 * Errors surface as `ApiError` with `status` + parsed JSON body.
 *
 * Auth model note: Dakota (DRF + SimpleJWT) returns the access/refresh pair in
 * the login *response body* and authenticates via the `Authorization` header —
 * there is no HttpOnly auth cookie and no CSRF token to send. `credentials` is
 * still `'include'` so Django's session cookie rides along for any non-API
 * (admin) route that needs it; the API itself ignores it.
 */
import { isIdleExpired } from '../lib/idle';
import { detectTimezone } from '../lib/timezones';
import { getActivePatientUuid } from './active-patient';
import {
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
} from './auth-tokens';

// BASE_URL is the host-only origin (NO `/api` prefix). Call sites pass the full
// path (e.g. '/api/auth/login/') — matching Orval's generated SDK paths, which
// include the prefix straight from the OpenAPI document. When the env var is
// unset, paths fall through as same-origin requests.
const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

const REFRESH_PATH = '/api/auth/refresh/';

/**
 * Answer every call from `src/dummy-data` instead of the network. Compared
 * inline so a build without the flag drops the import, dummy data and all.
 */
const USE_DUMMY_DATA = import.meta.env.VITE_USE_DUMMY_DATA === 'true';

// Endpoints that establish or renew credentials. They must never carry a bearer
// token, and a 401 from them is terminal — retrying after a refresh would either
// loop (refresh → 401 → refresh) or mask bad login credentials as a token issue.
//
// `/api/auth/login/verify/` — the second factor, and the step that actually
// returns the tokens — needs no entry of its own: the match below is a
// substring test, and every login step sits under the `login/` path.
const ANONYMOUS_PATHS = ['/api/auth/login/', REFRESH_PATH];

// The patient portal's own surface. `X-Patient-Uuid` is attached to these calls
// and NOWHERE else: it means "the record I am looking at", which is a question
// only the portal asks, and the EHR addresses charts by uuid in the path.
const PORTAL_PATH_PREFIX = '/api/patient-portal/';

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, body: unknown, message?: string) {
    super(message ?? `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

export interface ApiRequest extends Omit<RequestInit, 'body' | 'method'> {
  method?: string;
  body?: BodyInit | Record<string, unknown> | URLSearchParams | null;
  /** Mark the request as "form-encoded" — useful for form-login endpoints. */
  form?: boolean;
}

/**
 * Response envelope used by `apiFetchWithMeta` and the SDK mutator. Matches
 * Orval's `*Response = {data, status, headers}` discriminated-union members so
 * the generated SDK's types are accurate at runtime.
 */
export interface ApiResponseEnvelope<T> {
  data: T;
  status: number;
  headers: Headers;
}

function buildUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

function serializeBody(
  body: ApiRequest['body'],
  form: boolean | undefined,
): { body: BodyInit | null; contentType: string | null } {
  if (body == null) return { body: null, contentType: null };
  if (body instanceof FormData) return { body, contentType: null };
  if (body instanceof URLSearchParams) {
    return { body, contentType: 'application/x-www-form-urlencoded' };
  }
  if (form && typeof body === 'object') {
    const usp = new URLSearchParams(body as Record<string, string>);
    return { body: usp, contentType: 'application/x-www-form-urlencoded' };
  }
  if (typeof body === 'string') {
    return { body, contentType: 'application/json' };
  }
  return { body: JSON.stringify(body), contentType: 'application/json' };
}

/**
 * In-flight refresh, shared by every caller that 401s at the same time. Without
 * this, a page that fires several queries on mount would spend its single-use
 * refresh token N times in parallel; SimpleJWT's rotation + blacklist would
 * accept the first and reject the rest, logging the user out mid-load.
 */
let refreshInFlight: Promise<string | null> | null = null;

/**
 * Fired on `window` when the session cannot be recovered: the refresh token
 * was rejected, or a call still 401s with a freshly
 * minted access token (deactivated account). The transport cannot import
 * feature code, so the auth gate listens for this and signs the user out.
 */
export const AUTH_LOST_EVENT = 'dakota:auth-lost';

function emitAuthLost(): void {
  clearTokens();
  if (typeof window !== 'undefined') window.dispatchEvent?.(new Event(AUTH_LOST_EVENT));
}

/**
 * Exchange the stored refresh token for a new pair. Resolves to the new access
 * token, or `null` when there is nothing to refresh with / the refresh itself
 * was rejected — in which case the stored tokens are dropped, since a rejected
 * refresh token is permanently unusable.
 */
function refreshAccessToken(): Promise<string | null> {
  if (USE_DUMMY_DATA) return Promise.resolve(getAccessToken());
  const refresh = getRefreshToken();
  // No refresh cookie at all (it expired with the token) is as final as a
  // rejected one: nothing can recover this session.
  // Nor is an idle session renewed (`lib/idle`): background polling and the
  // sockets would otherwise keep a session nobody is using alive forever.
  if (!refresh || isIdleExpired()) {
    emitAuthLost();
    return Promise.resolve(null);
  }

  // Another tab may be refreshing with this same single-use token. If it
  // already has, the pair in the cookies is newer than `refresh`: use it.
  const rotatedElsewhere = () => {
    const current = getRefreshToken();
    return current !== null && current !== refresh;
  };

  const run = async (): Promise<string | null> => {
    try {
      if (rotatedElsewhere()) return getAccessToken();
      const resp = await fetch(buildUrl(REFRESH_PATH), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh }),
        credentials: 'include',
      });
      if (!resp.ok) {
        // Lost the race to a tab without Web Locks: its new pair is ours too.
        if (rotatedElsewhere()) return getAccessToken();
        emitAuthLost();
        return null;
      }
      // `refresh` is absent when the server does not rotate refresh tokens.
      const data = (await resp.json()) as { access: string; refresh?: string };
      setTokens(data.access, data.refresh ?? refresh);
      return data.access;
    } catch {
      // Network failure — leave the tokens alone; they may still be valid once
      // connectivity returns. The caller surfaces the original 401.
      return null;
    } finally {
      refreshInFlight = null;
    }
  };

  // One refresh at a time across tabs where the browser can (Web Locks);
  // `rotatedElsewhere` covers the rest.
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  refreshInFlight ??= locks ? locks.request('dakota-token-refresh', run) : run();

  return refreshInFlight;
}

/**
 * Renew the session with nobody at the keyboard. Only kiosk mode calls this: a
 * tablet waiting in the lobby makes no requests, and its refresh token would
 * otherwise age out between patients.
 */
export const keepSessionAlive = (): Promise<string | null> => refreshAccessToken();

/** One trip to the network. Split out so a 401 can replay it with a new token. */
async function sendOnce(
  path: string,
  init: ApiRequest,
  accessToken: string | null,
): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  const { body, contentType } = serializeBody(init.body, init.form);
  if (USE_DUMMY_DATA) return (await import('../dummy-data')).dummyFetch(path, { method, body });
  if (contentType && !headers.has('Content-Type')) headers.set('Content-Type', contentType);
  // Never clobber an Authorization header a caller set deliberately.
  if (accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  // Names this client in the audit log's Source column — the lobby tablet is its own.
  if (!headers.has('X-Client-Source')) headers.set('X-Client-Source', globalThis.location?.pathname?.startsWith('/kiosk') ? 'Kiosk' : 'Dakota Web');
  // The clock the user types bare times on (log times default to it) — the server judges "in the future" by it.
  if (!headers.has('X-Timezone')) headers.set('X-Timezone', detectTimezone());

  // Which record the portal is showing, when it is not the caller's own. Absent
  // means "my own", which is what every call made before this existed meant —
  // so an ordinary patient's traffic is byte-for-byte what it always was.
  if (path.includes(PORTAL_PATH_PREFIX) && !headers.has('X-Patient-Uuid')) {
    const activePatient = getActivePatientUuid();
    if (activePatient) headers.set('X-Patient-Uuid', activePatient);
  }

  return fetch(buildUrl(path), {
    ...init,
    method,
    headers,
    body,
    credentials: 'include',
  });
}

/**
 * A 401 on an authenticated call usually just means the short-lived access
 * token aged out. Refresh once and replay; a second 401 means the account
 * itself is rejected, which ends the session.
 */
async function retryOn401(path: string, init: ApiRequest, resp: Response): Promise<Response> {
  if (resp.status !== 401) return resp;
  const fresh = await refreshAccessToken();
  if (!fresh) return resp;
  const replay = await sendOnce(path, init, fresh);
  if (replay.status === 401) emitAuthLost();
  return replay;
}

/** The body as JSON when it parses, else the raw text; nothing for a 204. */
async function parseBody(resp: Response): Promise<unknown> {
  if (resp.status === 204) return undefined;
  const text = await resp.text();
  if (text.length === 0) return text;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Fired on `window` (`detail` = the version) when a response names a permission
 * set other than the last one seen. The backend stamps `X-Permissions-Version`
 * on every practice response — 403s included — so a role changed mid-session
 * reaches the screen on the user's next call, with no polling. The transport
 * cannot import feature code; the auth hooks listen and re-read `auth/me`.
 */
export const PERMISSIONS_VERSION_EVENT = 'dakota:permissions-version';

/**
 * Fired on `window` when the role refused something the user *did* — a save,
 * a delete, an export. Only for a 403 that carries `X-Permissions-Version`
 * (the role check, not the portal split), and never for a GET: a page the role
 * does not grant is already replaced by "Access Denied", and a background read
 * must not pop a dialog. The EHR shell shows the dialog.
 */
export const ACCESS_DENIED_EVENT = 'dakota:access-denied';

/** What the API says when the role refuses — shown under an "Access Denied" heading. */
export const ACCESS_DENIED_MESSAGE = 'You do not have permission to perform this action.';

function noteAccessDenied(resp: Response, method: string | undefined): void {
  if (resp.status !== 403 || (method ?? 'GET').toUpperCase() === 'GET') return;
  if (!resp.headers?.get('X-Permissions-Version')) return;
  if (typeof window !== 'undefined') window.dispatchEvent?.(new Event(ACCESS_DENIED_EVENT));
}

let lastPermissionsVersion: string | null = null;

function notePermissionsVersion(resp: Response): void {
  const version = resp.headers?.get('X-Permissions-Version');
  if (!version || version === lastPermissionsVersion) return;
  lastPermissionsVersion = version;
  if (typeof window !== 'undefined') {
    window.dispatchEvent?.(new CustomEvent(PERMISSIONS_VERSION_EVENT, { detail: version }));
  }
}

/**
 * The response body as a `Blob`, for endpoints that answer with a file rather
 * than JSON — `apiFetchWithMeta` reads every response as text and would
 * corrupt the bytes. Same bearer token and same refresh-once-on-401 as every
 * other call; it exists so a patient's document can be fetched through the API
 * instead of from the bucket URL, which is what keeps that URL off the client.
 */
export async function apiFetchBlob(path: string, init: ApiRequest = {}): Promise<Blob> {
  const resp = await retryOn401(path, init, await sendOnce(path, init, getAccessToken()));
  notePermissionsVersion(resp);

  // An error body is JSON even here, so it reads like every other failure.
  if (!resp.ok) throw new ApiError(resp.status, await parseBody(resp));

  return resp.blob();
}

/**
 * Lower-level request that returns the response envelope (`data`, `status`,
 * `headers`). Used by the SDK mutator (`./sdk-mutator.ts`) so that Orval's
 * generated discriminated-union return types are honoured at runtime.
 */
export async function apiFetchWithMeta<T = unknown>(
  path: string,
  init: ApiRequest = {},
): Promise<ApiResponseEnvelope<T>> {
  const isAnonymous = ANONYMOUS_PATHS.some((p) => path.includes(p));

  let resp = await sendOnce(path, init, isAnonymous ? null : getAccessToken());
  if (!isAnonymous) resp = await retryOn401(path, init, resp);
  // Before the error throw: a 403 is exactly when the version is most useful.
  notePermissionsVersion(resp);
  noteAccessDenied(resp, init.method);

  const parsed = await parseBody(resp);
  if (!resp.ok) throw new ApiError(resp.status, parsed);

  return { data: parsed as T, status: resp.status, headers: resp.headers };
}
