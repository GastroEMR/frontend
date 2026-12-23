/**
 * JWT storage for the Dakota backend, backed by cookies.
 *
 * Dakota (DRF + SimpleJWT) returns the access/refresh pair in the *body* of
 * `POST /api/auth/login/` and expects `Authorization: Bearer <access>` on every
 * authenticated call — it does not set an auth cookie itself. So JS has to hold
 * the pair, and `./client.ts` reads it here when building each request. The
 * cookies are storage only; the browser never authenticates with them.
 *
 * SECURITY POSTURE — read before changing this:
 * These cookies are readable by JavaScript, because JavaScript is what has to
 * put the token into the `Authorization` header. That means they are NOT
 * XSS-proof: script running on this origin can read them, exactly as it could
 * read `localStorage`. What this does buy over `localStorage` is real but
 * narrower — the token disappears from storage when it expires instead of
 * lingering forever, `Secure` keeps it off plaintext connections, and
 * `SameSite=Strict` stops it riding cross-site requests.
 *
 * The genuinely XSS-resistant design needs the *backend* to set `HttpOnly`
 * cookies on login and read credentials from them, which JS cannot do from this
 * side. If Dakota adds that, delete this module, drop the `Authorization`
 * header in `./client.ts`, and let `credentials: 'include'` carry the session.
 *
 * Kept separate from `features/auth/auth-storage.ts` (which stores the *user*
 * for UX) so the transport layer never imports feature code.
 */

const ACCESS_KEY = 'dakota_access';
const REFRESH_KEY = 'dakota_refresh';

/**
 * Marks the current sign-in as session-only.
 *
 * Held in `sessionStorage` because that dies with the browser tab-set exactly
 * as a session cookie does, so the marker can never outlive the tokens it
 * describes.
 *
 * It exists for the token refresh: `client.ts` re-writes the pair whenever it
 * renews an access token, and without knowing the original choice it would
 * write persistent cookies and quietly turn "don't remember me" into
 * "remember me" the first time the access token expired.
 */
const SESSION_ONLY_KEY = 'dakota_session_only';

function markSessionOnly(sessionOnly: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    if (sessionOnly) window.sessionStorage.setItem(SESSION_ONLY_KEY, '1');
    else window.sessionStorage.removeItem(SESSION_ONLY_KEY);
  } catch {
    // Storage can throw when blocked by privacy settings. Falling through means
    // the pair is treated as persistent, which is the pre-existing behaviour.
  }
}

/** True when this sign-in asked not to be remembered. */
export function isSessionOnly(): boolean {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return false;
    return window.sessionStorage.getItem(SESSION_ONLY_KEY) === '1';
  } catch {
    return false;
  }
}

/** Attributes shared by every write. `path=/` so the whole SPA sees the pair. */
const BASE_ATTRS = 'path=/; SameSite=Strict';

/**
 * `Secure` is added only on HTTPS. Setting it unconditionally would make the
 * browser silently drop the cookie on `http://localhost`, breaking dev login
 * with no visible error.
 */
function secureAttr(): string {
  return typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : '';
}

/**
 * Read a JWT's `exp` claim without verifying it.
 *
 * Only the expiry is wanted, and it is used purely to bound how long the
 * browser keeps the cookie — the backend still validates the signature on every
 * call, so a forged `exp` here buys an attacker nothing. Returns `null` for
 * anything that isn't a decodable JWT, which makes the caller fall back to a
 * session cookie.
 */
function jwtExpiry(token: string): Date | null {
  const exp = jwtClaim(token, 'exp');
  return exp === null ? null : new Date(exp * 1000);
}

/** A numeric claim read from a JWT without verifying it, or `null`. Same caveat as `jwtExpiry`. */
function jwtClaim(token: string, name: string): number | null {
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    const b64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const value = (JSON.parse(atob(padded)) as Record<string, unknown>)[name];
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  for (const part of document.cookie.split(';')) {
    const raw = part.trim();
    if (raw.startsWith(`${name}=`)) {
      return decodeURIComponent(raw.slice(name.length + 1));
    }
  }
  return null;
}

/**
 * Write a cookie that dies with its token. A `null` expiry writes a session
 * cookie, so an undecodable token is cleared when the browser closes rather
 * than being kept indefinitely.
 */
function writeCookie(name: string, value: string, expires: Date | null): void {
  if (typeof document === 'undefined') return;
  const expiryAttr = expires ? `; expires=${expires.toUTCString()}` : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; ${BASE_ATTRS}${secureAttr()}${expiryAttr}`;
}

function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; ${BASE_ATTRS}${secureAttr()}; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}

export function getAccessToken(): string | null {
  return readCookie(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  return readCookie(REFRESH_KEY);
}

/**
 * Seconds of inactivity the backend allows before logoff (`IDLE_TIMEOUT_MINUTES`,
 * carried on the refresh token's `idle` claim), or `null` when signed out or
 * the token predates the claim.
 */
export function idleLimitSeconds(): number | null {
  const refresh = getRefreshToken();
  return refresh ? jwtClaim(refresh, 'idle') : null;
}

/**
 * Store the pair.
 *
 * `remember` decides how long the browser keeps the cookies, not how long the
 * tokens are valid for — that is the backend's `exp`, and nothing here can
 * extend it:
 *
 *  - `true`  → cookies expire with the token, so the session survives closing
 *              the browser and the user comes straight back in.
 *  - `false` → session cookies, dropped when the browser closes. The tokens may
 *              still be valid, but this browser no longer holds them.
 *
 * Defaults to `true` so callers that predate the remember-me flag keep the
 * behaviour they had.
 */
export function setTokens(access: string, refresh: string, remember?: boolean): void {
  /*
   * An omitted `remember` means "keep whatever the last sign-in chose" — which
   * is what the refresh path wants. Only `login` passes the flag explicitly.
   */
  const persist = remember ?? !isSessionOnly();

  if (remember !== undefined) markSessionOnly(!remember);

  writeCookie(ACCESS_KEY, access, persist ? jwtExpiry(access) : null);
  writeCookie(REFRESH_KEY, refresh, persist ? jwtExpiry(refresh) : null);
}

export function clearTokens(): void {
  deleteCookie(ACCESS_KEY);
  deleteCookie(REFRESH_KEY);
  markSessionOnly(false);
}
