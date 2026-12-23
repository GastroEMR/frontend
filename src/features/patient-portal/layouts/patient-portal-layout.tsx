import { Suspense, useState } from 'react';
import { Box } from '@mui/material';
import { Outlet, useLocation } from 'react-router-dom';
import { MaterialSymbol, RouteFallback } from '../../../components/common';
import { usePortalCharts } from '../hooks/use-portal-charts';
import { usePushRegistration } from '../../../hooks/use-push-registration';
import { patientPortalNotificationsDevicesCreate } from '../../../sdk/patient-portal';
import { usePatientProfile } from '../profile/hooks/use-patient-profile';
import {
  bodySx,
  mainColumnSx,
  mainSx,
  shellSx,
  viewingBannerSx,
} from './patient-portal-layout-styles';
import PatientPortalSidebar from './patient-portal-sidebar';
import PatientPortalSkeleton from './patient-portal-skeleton';
import PatientPortalTopBar from './patient-portal-topbar';

/**
 * "You are viewing Sam Ward's record." Nothing at all on your own.
 *
 * Reads the same hook the switcher does, so the two can never disagree about
 * whose record is on screen — TanStack Query hands both the one cached list.
 */
function ViewingBanner() {
  const { active } = usePortalCharts();
  if (!active || active.is_self) return null;

  return (
    <Box sx={viewingBannerSx} role="status">
      <MaterialSymbol name="person" size={16} />
      You are viewing {active.full_name}’s record.
    </Box>
  );
}

/**
 * The patient portal's frame: top bar, section list, content well.
 *
 * A layout `<Route>` like `AppLayout`, but deliberately not `AppLayout` — that
 * one is the practice's navbar, and the two products share a bundle, not a
 * chrome. Every portal screen renders into the `<Outlet />` here.
 *
 * The drawer's open state lives here rather than in the sidebar because the
 * top bar's menu button toggles it and the sidebar's rows close it; the only
 * place both can see is their parent.
 *
 * IT STORES THE PATH IT WAS OPENED ON, not a boolean. The drawer has to close
 * on navigation — including the kind no click handler sees: browser back, a
 * link inside a page, a redirect — and on a phone one left standing over the
 * screen it opened is the bug. Holding the path makes that fall out of a
 * comparison during render, where the obvious version is a `useEffect` that
 * calls `setState` on every navigation and cascades a second render each time
 * (`react-hooks/set-state-in-effect` refuses it, correctly).
 */
export default function PatientPortalLayout() {
  const { pathname } = useLocation();
  const [openedAt, setOpenedAt] = useState<string | null>(null);

  // Open only while the address has not moved since the menu button was hit.
  const isNavOpen = openedAt === pathname;
  // The first read after sign-in: the portal draws in grey until it lands, so
  // the name, photo and cards appear together instead of popping in one by one.
  const { isLoading } = usePatientProfile();
  const closeNav = () => setOpenedAt(null);
  // Browser push. Before the loading return so the hook order is fixed.
  usePushRegistration(patientPortalNotificationsDevicesCreate);

  if (isLoading) return <PatientPortalSkeleton />;

  return (
    <Box sx={shellSx}>
      <PatientPortalTopBar
        onToggleNav={() => setOpenedAt(isNavOpen ? null : pathname)}
        isNavOpen={isNavOpen}
      />

      <Box sx={bodySx}>
        {/* Rows still close it themselves: tapping the section you are
            already on does not move the address, so nothing else would. */}
        <PatientPortalSidebar isOpen={isNavOpen} onClose={closeNav} />

        <Box sx={mainColumnSx}>
          {/*
            Says, in the content column, that you are reading somebody else's
            record. The switcher in the corner is easy to miss, and reading the
            wrong child's medication list is a clinical-safety event rather than
            a UI annoyance — so the fact is stated until it stops being true.
            It renders nothing while you are on your own record.
          */}
          <ViewingBanner />

          <Box component="main" sx={mainSx}>
            <Suspense fallback={<RouteFallback />}>
              <Outlet />
            </Suspense>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
