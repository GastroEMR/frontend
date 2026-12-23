import { Suspense, useEffect, useState } from 'react';
import { Box } from '@mui/material';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CustomDialog, RouteFallback } from '../../../../components/common';
import Navbar from '../navbar/navbar';
import { ALL_NAV, requiredFor } from '../../nav-items';
import { clearSession, getSession } from '../../../auth/auth-storage';
import { useMe, usePermissionCheck } from '../../../auth/hooks/use-permissions';
import NoAccessPage from '../../../auth/pages/no-access-page';
import AccessDenied from '../../../auth/components/access-denied';
import { ACCESS_DENIED_EVENT } from '../../../../api/client';
import { getRefreshToken } from '../../../../api/auth-tokens';
import { useAuthLogoutCreate } from '../../../../sdk/auth';
import { useNoticeToast } from '../../../../hooks/use-notice-toast';
import { unregisterPushDevice, usePushRegistration } from '../../../../hooks/use-push-registration';
import { notificationsDevicesCreate, notificationsDevicesUnregisterCreate } from '../../../../sdk/notifications';
import { useMyDirectoryRecord } from '../../../settings/hooks/practice-hooks/practice-use-providers';
import { useChartAlertsSession } from '../../../patients';
import { palette } from '../../../../theme/palette';

/**
 * Authenticated app shell: renders the role-aware Navbar above the routed page.
 * Owns navigation + logout so the Navbar can stay presentational.
 *
 * Gates by the signed-in role: the navbar shows only the sections it grants,
 * and a page it does not grant sends the user to the first section it does
 * (KAN-2080: signing in lands on /dashboard, which not every role holds) —
 * "Access Denied" only when there is none. An action the API refuses on the role (`ACCESS_DENIED_EVENT`)
 * shows the same message in a dialog. `useMe` keeps the codes current mid-session.
 *
 * Also hosts the toast for every authenticated page, so an action that redirects
 * *into* the app — signing in, for one — can report its result here.
 */
export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const session = getSession();
  const { snackbar, showSuccess } = useNoticeToast();
  const can = usePermissionCheck();
  useMe(() => showSuccess('Your access has been updated.'));
  const items = ALL_NAV.filter((item) => can(item.permission));
  const allowed = can(requiredFor(location.pathname));
  // Each item's path needs exactly its own code (nav-items.test.ts), so this target is always allowed.
  const fallback = items.find((item) => item.path !== location.pathname)?.path;
  const [isDenied, setIsDenied] = useState(false);

  useEffect(() => {
    const onDenied = () => setIsDenied(true);
    window.addEventListener(ACCESS_DENIED_EVENT, onDenied);
    return () => window.removeEventListener(ACCESS_DENIED_EVENT, onDenied);
  }, []);
  // Own directory row, for the picture on the bar. Same query the profile page
  // reads, and every directory write invalidates it — so a new photo shows
  // here the moment it is saved.
  const { record: me } = useMyDirectoryRecord();
  usePushRegistration(notificationsDevicesCreate);
  useChartAlertsSession();
  // The clinic visit note is a full-screen workspace: no navbar, its own back arrow.
  const fullScreen = /^\/encounters\/visit\/[^/]+\/?$/.test(location.pathname);

  /**
   * Runs whether or not the server-side revoke succeeded: the local session is
   * gone either way, so reporting a failure would contradict what the user can
   * see. The confirmation is handed to the login page, which outlives this one.
   */
  const finishLogout = () => {
    clearSession();
    navigate('/login', { replace: true, state: { notice: 'You have been signed out.' } });
  };

  const logoutMutation = useAuthLogoutCreate({ mutation: { onSuccess: finishLogout, onError: finishLogout } });

  /**
   * Dakota's logout blacklists the refresh token, so it must be sent in the
   * body. With no token stored there is nothing to revoke — drop the local
   * session directly rather than firing a request that would 400.
   *
   * Push is switched off first, while the token still works, so the next
   * person on this browser does not get this account's notifications.
   */
  const handleLogout = async () => {
    if (logoutMutation.isPending) return;
    await unregisterPushDevice(notificationsDevicesUnregisterCreate);
    const refresh = getRefreshToken();
    if (!refresh) finishLogout();
    else logoutMutation.mutate({ data: { refresh } });
  };

  return (
    <Box
      sx={{
        // Pinned to the viewport rather than growing with content: the window
        // itself never scrolls, so the navbar is always reachable and pages can
        // own a definite height (a full-height grid needs one to divide up).
        // dvh, not vh: on mobile, vh includes the browser toolbar and hides the page bottom.
        height: '100dvh',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: palette.neutral['05'],
        // On paper the shell is as tall as the page it prints, on white.
        '@media print': { height: 'auto', overflow: 'visible', backgroundColor: palette.background.default },
      }}
    >
      <Box sx={{ flexShrink: 0, display: fullScreen ? 'none' : undefined }} data-no-print>
        <Navbar
          items={items}
          activePath={location.pathname}
          userEmail={session?.email}
          userId={me?.id}
          avatarUrl={me?.avatarUrl}
          onNavigate={(path) => navigate(path)}
          onLogout={handleLogout}
        />
      </Box>
      {/*
        Scrolling lives here, not on the window. `minHeight: 0` lets this flex
        child shrink below its content so the overflow resolves here; without it
        the box would grow and push the page height instead.
      */}
      {/*
        A phone on its side leaves ~280px under the navbar, and a full-height list
        (`DataTable fillHeight`) gives its header, filters and pager their room
        first — the rows got 0px and the page read as empty. Below that height a
        page is never shorter than 560px, so the rows get room and `main` scrolls.
      */}
      <Box
        component="main"
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          // `&&` outranks the page root's own `minHeight: 0` (listPageSx).
          '@media (max-height: 500px)': { '&& > *': { minHeight: 560 } },
        }}
      >
        {/* Pages are lazy chunks; the shell stays up while one loads. */}
        <Suspense fallback={<RouteFallback />}>
          {allowed ? <Outlet /> : fallback ? <Navigate to={fallback} replace /> : <NoAccessPage />}
        </Suspense>
      </Box>
      {snackbar}
      <CustomDialog open={isDenied} onClose={() => setIsDenied(false)} title="" width={{ xs: '92vw', sm: 440 }}>
        <AccessDenied />
      </CustomDialog>
    </Box>
  );
}
