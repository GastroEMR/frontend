import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  idleLimitSeconds,
  setTokens,
} from './auth-tokens';

/**
 * Cookie jar that keeps the *raw* write strings as well as the resolved values,
 * so tests can assert on the attributes (`expires`, `Secure`, `SameSite`) and
 * not just the round trip.
 */
function installCookieJar(protocol = 'https:') {
  const jar = new Map<string, string>();
  const writes: string[] = [];

  vi.stubGlobal('document', {
    get cookie() {
      return [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    },
    set cookie(raw: string) {
      writes.push(raw);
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
  vi.stubGlobal('location', { protocol });

  /*
   * A real `sessionStorage`, not a bare `{}`. It is where the remember-me
   * marker lives (`SESSION_ONLY_KEY`), and the module reads it back on every
   * refresh — with `window` stubbed empty, `isSessionOnly()` silently answers
   * `false` and the "don't remember me" tests below would pass for the wrong
   * reason.
   */
  const store = new Map<string, string>();
  vi.stubGlobal('window', {
    sessionStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    },
  });

  return { writes };
}

/** Unsigned JWT carrying just an `exp` — enough for the expiry reader. */
function jwtWithExp(epochSeconds: number): string {
  const payload = Buffer.from(JSON.stringify({ exp: epochSeconds })).toString('base64url');
  return `header.${payload}.signature`;
}

describe('auth-tokens — cookie storage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('round-trips the pair', () => {
    installCookieJar();
    setTokens('access-1', 'refresh-1');

    expect(getAccessToken()).toBe('access-1');
    expect(getRefreshToken()).toBe('refresh-1');
  });

  it('reads the idle limit off the refresh token, null without one', () => {
    installCookieJar();
    expect(idleLimitSeconds()).toBeNull();

    const exp = Math.floor(Date.now() / 1000) + 600;
    const refresh = `h.${Buffer.from(JSON.stringify({ exp, idle: 300 })).toString('base64url')}.s`;
    setTokens('access-1', refresh);
    expect(idleLimitSeconds()).toBe(300);

    // A token from before the claim existed.
    setTokens('access-1', jwtWithExp(exp));
    expect(idleLimitSeconds()).toBeNull();
  });

  it('clears both tokens', () => {
    installCookieJar();
    setTokens('access-1', 'refresh-1');

    clearTokens();

    expect(getAccessToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
  });

  it('bounds the cookie lifetime by the JWT exp claim', () => {
    const { writes } = installCookieJar();
    const expSeconds = Math.floor(Date.now() / 1000) + 3600;

    setTokens(jwtWithExp(expSeconds), 'refresh-1');

    const accessWrite = writes.find((w) => w.startsWith('dakota_access='))!;
    expect(accessWrite).toContain('expires=');
    // The cookie must die exactly when the token does, not later.
    const expires = accessWrite.match(/expires=([^;]+)/)![1];
    expect(new Date(expires).getTime()).toBe(expSeconds * 1000);
  });

  it('falls back to a session cookie when the token is not a decodable JWT', () => {
    const { writes } = installCookieJar();

    setTokens('not-a-jwt', 'also-not-a-jwt');

    // No `expires` at all → cleared when the browser closes, rather than kept
    // indefinitely the way localStorage did.
    expect(writes.every((w) => !w.includes('expires='))).toBe(true);
  });

  it('marks cookies Secure + SameSite=Strict over HTTPS', () => {
    const { writes } = installCookieJar('https:');
    setTokens('access-1', 'refresh-1');

    expect(writes[0]).toContain('Secure');
    expect(writes[0]).toContain('SameSite=Strict');
  });

  it('omits Secure over plain HTTP so dev login still works', () => {
    const { writes } = installCookieJar('http:');
    setTokens('access-1', 'refresh-1');

    // A Secure cookie on http://localhost is dropped silently by the browser.
    expect(writes[0]).not.toContain('Secure');
    expect(getAccessToken()).toBe('access-1');
  });
});


/**
 * "Keep me signed in" — how long the BROWSER holds the pair, never how long
 * the tokens are valid for. `remember` picks the cookie lifetime; the
 * backend's `exp` is untouched either way.
 */
describe('auth-tokens — remember me', () => {
  afterEach(() => vi.unstubAllGlobals());

  const hourFromNow = () => jwtWithExp(Math.floor(Date.now() / 1000) + 3600);
  const accessWrite = (writes: string[]) =>
    writes.filter((raw) => raw.startsWith('dakota_access=')).pop() ?? '';

  it('ticked, the cookie outlives the browser', () => {
    const { writes } = installCookieJar();

    setTokens(hourFromNow(), 'refresh-1', true);

    expect(accessWrite(writes)).toContain('expires=');
  });

  it('unticked, it is a session cookie the browser drops on close', () => {
    const { writes } = installCookieJar();

    setTokens(hourFromNow(), 'refresh-1', false);

    expect(accessWrite(writes)).not.toContain('expires=');
  });

  it('a refresh keeps the choice the sign-in made', () => {
    // The bug this module's own header warns about: the refresh path passes no
    // `remember`, and without remembering the original answer it would write a
    // persistent cookie and quietly turn "don't remember me" into "remember
    // me" the first time an access token expired.
    const { writes } = installCookieJar();
    setTokens(hourFromNow(), 'refresh-1', false);

    setTokens(hourFromNow(), 'refresh-2');

    expect(accessWrite(writes)).not.toContain('expires=');
  });

  it('and a remembered sign-in stays remembered across a refresh', () => {
    const { writes } = installCookieJar();
    setTokens(hourFromNow(), 'refresh-1', true);

    setTokens(hourFromNow(), 'refresh-2');

    expect(accessWrite(writes)).toContain('expires=');
  });

  it('signing out forgets the choice, so the next sign-in starts clean', () => {
    const { writes } = installCookieJar();
    setTokens(hourFromNow(), 'refresh-1', false);

    clearTokens();
    setTokens(hourFromNow(), 'refresh-2');

    expect(accessWrite(writes)).toContain('expires=');
  });
});
