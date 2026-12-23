import { UserTypeEnum, type User } from '../../sdk/schemas';
import { setActivePatientUuid } from '../../api/active-patient';
import { clearKioskLock } from '../../lib/kiosk-lock';
import { clearTokens, getRefreshToken, setTokens } from '../../api/auth-tokens';
import { markActivity } from '../../lib/idle';
import { queryClient } from '../../lib/query-client';
import { PORTAL_ROOT_PATH } from '../patient-portal/layouts/patient-portal-nav';

/**
 * Client-side session for the Dakota backend.
 *
 * Called at the *end* of a login — either the verify-code step, or the password
 * step on a browser whose `device_token` let it skip the code. Both answer with
 * the same three fields, which is all `SessionPayload` asks for.
 *
 * Two things are persisted, deliberately split:
 *  - the JWT pair → `api/auth-tokens` (transport concern; read by the fetch
 *    client to build the `Authorization` header)
 *  - the user payload → here, purely for UX (routing guards, showing the email)
 *
 * The user carries `user_type`, which says which of the two portals the
 * account belongs in (see `portalOf`), and `permissions` — the codes the
 * account's role grants — with their `permissions_version`. The screens gate on
 * those codes (`hooks/use-permissions`); the API is what actually enforces them.
 */
const SESSION_KEY = 'dakota_session';

/** Fired on `window` when the stored user is replaced mid-session. */
export const SESSION_USER_EVENT = 'dakota:session-user';

/**
 * Always `localStorage`, and never cleared by signing out.
 *
 * It answers "has this browser passed the second factor lately", which is a
 * fact about the browser, not about the session — surviving sign-out is the
 * whole point of it. The backend expires it on its own after
 * `TRUSTED_DEVICE_LIFETIME_HOURS`, and a password reset revokes it early.
 */
const DEVICE_TOKEN_KEY = 'dakota_device_token';

/** What both ways into a session hand over. */
export interface SessionPayload {
  access: string;
  refresh: string;
  user: User;
}

/**
 * Persist the session.
 *
 * The user payload always goes to `localStorage`, and `remember` is carried by
 * `setTokens` alone — the cookies it writes are what decide how long this
 * browser holds a session, and `getSession` reads them back. The two used to
 * disagree: a "don't remember me" login put the user in `sessionStorage`
 * (per TAB) while the tokens went to session cookies (per BROWSER), so an
 * emailed link opened in a new tab found valid credentials and no user, and
 * bounced a signed-in patient to the sign-in screen.
 */
export function setSession(session: SessionPayload, remember = true): void {
  // Left over from the old split: a session written by a build that used it.
  sessionStorage.removeItem(SESSION_KEY);
  // A session that expired without a sign-out leaves the last account's rows
  // cached (`auth/me` never goes stale); the new account starts empty.
  queryClient.clear();
  // A lock left by a session that ended without signing out would hold this
  // account on a screen only the old account's PIN opens.
  clearKioskLock();
  localStorage.setItem(SESSION_KEY, JSON.stringify(session.user));
  // The idle clock starts at sign-in, not at whatever the last session left behind.
  markActivity(true);
  setTokens(session.access, session.refresh, remember);
}

/**
 * The signed-in user, or `null`.
 *
 * Gated on the refresh cookie, which is the one thing that actually expires:
 * no refresh token means the session is over — the browser was closed on a
 * "don't remember me" login, or the token aged out — and the stored user is a
 * leftover that would otherwise draw a signed-in shell that 401s on every call.
 */
export function getSession(): User | null {
  if (!getRefreshToken()) return null;
  const raw = localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

/** The signed-in user's initials — what a log row's "Confirm my initials" stamps. */
export const sessionInitials = (): string => {
  const user = getSession();
  return user ? `${user.first_name?.[0] ?? ''}${user.last_name?.[0] ?? ''}`.toUpperCase() : '';
};

/** The signed-in user's first and last name — shown beside the initials they are about to stamp (KAN-2655). */
export const sessionFullName = (): string => {
  const user = getSession();
  return user ? [user.first_name, user.last_name].filter(Boolean).join(' ') : '';
};

/**
 * Replace the stored user with a fresher copy — `auth/me`'s answer after the
 * role changed — and tell whoever renders from it. Tokens are untouched, and a
 * signed-out browser stays signed out.
 */
export function updateSessionUser(user: User): void {
  if (!getSession()) return;
  localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event(SESSION_USER_EVENT));
}

export function clearSession(): void {
  // Both, because sign-out should not depend on which box was ticked at login.
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
  clearTokens();
  // Which record the portal was showing goes with the session. A shared home
  // computer is the case the portal's own account menu already worries about,
  // and the next person to sign in must not land on the last one's child.
  setActivePatientUuid(null);
  // A kiosk lock belongs to the session that set it.
  clearKioskLock();
  // Last, after the patient is unset (`api/active-patient`): the next account
  // must not be served this one's cached schedule, tasks or permissions.
  queryClient.clear();
  // The device token deliberately survives: signing out is not a reason to be
  // asked for a new code, and the server is what decides when this one dies.
}

/**
 * The proof this browser verified a code recently, or `null`.
 *
 * Sent with the password so the server can skip the code. Absent, expired or
 * junk are all the same answer — a code in the inbox — so nothing here needs
 * to validate it.
 */
export function getDeviceToken(): string | null {
  return localStorage.getItem(DEVICE_TOKEN_KEY);
}

/** Remember this browser, replacing whatever token it held before. */
export function setDeviceToken(token: string): void {
  localStorage.setItem(DEVICE_TOKEN_KEY, token);
}

export function isAuthenticated(): boolean {
  return getSession() !== null;
}

/**
 * The two front doors: the EHR the practice works in, and the patient portal.
 *
 * One login serves both — `POST /api/auth/login/` answers with `user_type`, and
 * that is the only thing separating them client-side. The server decides it
 * from the profile rows the account carries; see `UserSerializer.get_user_type`.
 */
export type Portal = 'patient' | 'provider';

/** Where a signed-in account of each portal lands, and is bounced back to. */
/**
 * Where a fresh session lands: `next` when the gate sent the visitor to sign
 * in from a page of THEIR portal (an emailed link to a form), else home.
 *
 * Only a same-portal, same-origin path is honoured — a `next` that names
 * another portal, another site or a bare `//host` is ignored rather than
 * redirected to, so a crafted link cannot walk a signed-in patient anywhere.
 */
export function landingFor(portal: Portal, next: string | null): string {
  const home = PORTAL_HOME[portal];
  if (!next || !next.startsWith('/') || next.startsWith('//')) return home;
  const inPortal = portal === 'patient' ? next.startsWith('/patient/') : !next.startsWith('/patient');
  return inPortal ? next : home;
}

export const PORTAL_HOME: Record<Portal, string> = {
  // The portal's own first section, from its nav — one answer to "where does a
  // patient start", shared with the `/patient` redirect.
  patient: PORTAL_ROOT_PATH,
  provider: '/dashboard',
};

/**
 * Which portal this account belongs in.
 *
 * Anything that is not exactly `'patient'` is the EHR — the door every existing
 * account already uses. That direction matters: a session stored by a build
 * from before `user_type` existed still reads back, and an unrecognised value
 * can never open the patient side by accident. So the check stays a comparison
 * against one string rather than a lookup that trusts whatever was stored.
 */
export function portalOf(user: User | null): Portal {
  return user?.user_type === UserTypeEnum.patient ? 'patient' : 'provider';
}
