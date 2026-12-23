import { useEffect } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { clearSession, getSession, portalOf, PORTAL_HOME, type Portal } from '../auth-storage';
import { PORTAL_LOGIN } from '../auth-paths';
import { useIdleLogout } from '../hooks/use-idle-logout';
import { AUTH_LOST_EVENT } from '../../../api/client';
import { getRefreshToken } from '../../../api/auth-tokens';
import { authLogoutCreate } from '../../../sdk/auth';

interface ProtectedRouteProps {
  /**
   * Which portal the routes behind this gate belong to.
   *
   * Required, with no default: a gate that guesses would let a patient into
   * whichever tree forgot to say, and the EHR is the tree with everyone else's
   * chart in it.
   */
  portal: Portal;
}

/**
 * Layout route that gates its children on the session AND on the portal.
 *
 * No session → this portal's own sign-in, so a patient whose session has
 * lapsed meets the portal's front door rather than the practice's.
 *
 * A session belonging to the OTHER portal → that portal's home, rather than a
 * sign-in form: the user is signed in perfectly well, they have just followed a
 * link into the half of the app that is not theirs, and bouncing them to a
 * login screen would read as having been logged out.
 *
 * This is a client-side guard, so it decides what the browser *shows*, never
 * what it may *read* — the API is what enforces access to data. Inside the
 * EHR, `AppLayout` then gates each section on the role's permission codes; the
 * backend's `docs/practice-roles.md` § Enforcement is where the API does.
 */
export default function ProtectedRoute({ portal }: ProtectedRouteProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getSession();

  useEffect(() => {
    const onLost = () => {
      clearSession();
      navigate(PORTAL_LOGIN[portal], {
        replace: true,
        state: { notice: 'Your session has expired. Please sign in again.' },
      });
    };
    window.addEventListener(AUTH_LOST_EVENT, onLost);
    return () => window.removeEventListener(AUTH_LOST_EVENT, onLost);
  }, [portal, navigate]);

  // Automatic logoff. Here because both portals — and the kiosk — sit behind
  // this gate, so there is exactly one clock.
  const signOutIdle = () => {
    // Revoke the refresh token while it still works; the sign-out does not wait on it.
    const refresh = getRefreshToken();
    if (refresh) void authLogoutCreate({ refresh }).catch(() => undefined);
    clearSession();
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    navigate(`${PORTAL_LOGIN[portal]}?next=${next}`, {
      replace: true,
      state: { notice: 'You were signed out due to inactivity.' },
    });
  };
  useIdleLogout(signOutIdle);

  if (!user) {
    // Remember where they were going: an emailed link to a form lands on the
    // sign-in screen, and the form is what they should see after it.
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`${PORTAL_LOGIN[portal]}?next=${next}`} replace />;
  }

  const theirs = portalOf(user);
  if (theirs !== portal) {
    return <Navigate to={PORTAL_HOME[theirs]} replace />;
  }

  return <Outlet />;
}
