import { describe, expect, it, vi } from 'vitest';
import type { User } from '../../sdk/schemas';
import { PORTAL_HOME, portalOf } from './auth-storage';

/**
 * `portalOf` is the whole of the portal split on the client: it decides where a
 * login lands and what `ProtectedRoute` will let a session see. The cases below
 * are the ones that decide it wrong in the dangerous direction.
 */

/**
 * Cast because two of the cases below are values `UserTypeEnum` does not
 * contain — an old stored session, and a string from a future backend. Those
 * are exactly the cases worth testing: the type says they cannot happen,
 * `localStorage` says otherwise.
 */
const user = (userType?: string) => ({ email: 'a@b.test', user_type: userType }) as unknown as User;

describe('portalOf', () => {
  it('sends a patient to the patient portal', () => {
    expect(portalOf(user('patient'))).toBe('patient');
  });

  it('sends a provider to the EHR', () => {
    expect(portalOf(user('provider'))).toBe('provider');
  });

  it.each([
    ['a session stored before user_type existed', user(undefined)],
    ['a value nobody recognises', user('administrator')],
    ['no session at all', null],
  ])('falls back to the EHR for %s', (_label, value) => {
    // Never `patient`: the fallback must not be able to open the portal that
    // shows somebody their own chart.
    expect(portalOf(value)).toBe('provider');
  });

  it('gives every portal a home to land on', () => {
    expect(PORTAL_HOME.patient).toBe('/patient/dashboard');
    expect(PORTAL_HOME.provider).toBe('/dashboard');
  });
});

describe('landingFor', () => {
  it('honours a same-portal path and falls back to home otherwise', async () => {
    const { landingFor, PORTAL_HOME } = await import('./auth-storage');
    expect(landingFor('patient', '/patient/forms/interview')).toBe('/patient/forms/interview');
    expect(landingFor('patient', null)).toBe(PORTAL_HOME.patient);
    // Another portal, another site, a protocol-relative host: never followed.
    expect(landingFor('patient', '/dashboard')).toBe(PORTAL_HOME.patient);
    expect(landingFor('provider', '/patient/forms')).toBe(PORTAL_HOME.provider);
    expect(landingFor('patient', 'https://evil.example/patient/x')).toBe(PORTAL_HOME.patient);
    expect(landingFor('patient', '//evil.example/patient/x')).toBe(PORTAL_HOME.patient);
    expect(landingFor('provider', '/settings/master/payer')).toBe('/settings/master/payer');
  });
});

/**
 * The bug this guards: a "don't remember me" login used to put the user in
 * `sessionStorage` (per tab) while the tokens went to cookies (per browser),
 * so an emailed link opened in a NEW TAB found valid credentials, no user, and
 * bounced a signed-in patient to the sign-in screen.
 *
 * The cookie jar is the tokens module's business, so it is mocked: what is
 * under test is only that the user is stored where every tab can see it, and
 * that the refresh token is what decides whether a session still exists.
 */
vi.mock('../../api/auth-tokens', () => ({
  setTokens: vi.fn(),
  clearTokens: vi.fn(),
  getRefreshToken: () => refreshCookie,
}));
let refreshCookie: string | null = null;

describe('getSession', () => {
  it('reads back in a fresh tab, and is null once the cookies are gone', async () => {
    const store = (): Storage => {
      const map = new Map<string, string>();
      return {
        getItem: (k) => map.get(k) ?? null,
        setItem: (k, v) => void map.set(k, v),
        removeItem: (k) => void map.delete(k),
        clear: () => map.clear(),
      } as unknown as Storage;
    };
    vi.stubGlobal('localStorage', store());
    vi.stubGlobal('sessionStorage', store());

    const { setSession, getSession } = await import('./auth-storage');
    refreshCookie = 'r';
    setSession({ access: 'a', refresh: 'r', user: user('patient') }, false);

    // What a new tab has: the cookies, and an empty sessionStorage.
    sessionStorage.clear();
    expect(getSession()?.user_type).toBe('patient');

    // Browser closed on a session-only login: cookies dropped, user left over.
    refreshCookie = null;
    expect(getSession()).toBeNull();
  });
});

describe('session change clears the query cache and the kiosk lock', () => {
  it('drops cached rows and the lock on sign-out and on a new sign-in', async () => {
    const store = (): Storage => {
      const map = new Map<string, string>();
      return {
        getItem: (k) => map.get(k) ?? null,
        setItem: (k, v) => void map.set(k, v),
        removeItem: (k) => void map.delete(k),
        clear: () => map.clear(),
      } as unknown as Storage;
    };
    vi.stubGlobal('localStorage', store());
    vi.stubGlobal('sessionStorage', store());
    const { queryClient } = await import('../../lib/query-client');
    const { clearSession, setSession } = await import('./auth-storage');
    const { getKioskLock, setKioskLock } = await import('../../lib/kiosk-lock');

    queryClient.setQueryData(['last-account'], 1);
    setKioskLock('/kiosk');
    clearSession();
    expect(queryClient.getQueryData(['last-account'])).toBeUndefined();
    expect(getKioskLock()).toBeNull();

    queryClient.setQueryData(['last-account'], 1);
    setKioskLock('/kiosk');
    setSession({ access: 'a', refresh: 'r', user: user('provider') });
    expect(queryClient.getQueryData(['last-account'])).toBeUndefined();
    expect(getKioskLock()).toBeNull();
  });
});
