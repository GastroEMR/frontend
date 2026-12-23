import { useSyncExternalStore } from 'react';
import { Box } from '@mui/material';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { getKioskLock, subscribeKioskLock } from '../../../lib/kiosk-lock';
import { palette } from '../../../theme/palette';
import { KioskExitButton, KioskThankYou } from '../../schedule';

const LOBBY = '/kiosk';

/**
 * While kiosk mode is on, the device stays on the kiosk's page: any other URL —
 * typed, bookmarked, the back button, a new tab — is sent straight back. On a
 * staff page whose kiosk overlay is gone (the page was reloaded) and that has
 * nothing left for the patient to sign, the kiosk's own closing screen covers
 * it until the kiosk PIN is entered (KAN-1907) — the same screen the signing
 * flow ends on, so a reload changes nothing the patient can see.
 */
export default function KioskLockGuard() {
  const lock = useSyncExternalStore(subscribeKioskLock, getKioskLock);
  const { pathname } = useLocation();

  if (lock && pathname !== lock) return <Navigate to={lock} replace />;
  return (
    <>
      <Outlet />
      {/* Under the signing flow (`zIndex.modal + 10`): visible only when no flow is open. */}
      {lock && lock !== LOBBY && (
        <Box
          sx={{
            position: 'fixed', inset: 0, zIndex: (t) => t.zIndex.modal + 5, overflowY: 'auto',
            backgroundColor: palette.neutral['05'], display: 'flex', flexDirection: 'column', alignItems: 'center',
            px: { xs: 2, sm: 4 }, py: { xs: 2, sm: 4 },
          }}
        >
          {/* The signing flow's own chrome, so the patient sees the one screen they were on. */}
          <Box sx={{ width: '100%', maxWidth: 820, display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
            <Box component="img" src={`${import.meta.env.BASE_URL}gastroemr-logo.svg`} alt="GastroEMR" sx={{ height: 32 }} />
            <KioskExitButton label="Exit kiosk mode" onExit={() => undefined} />
          </Box>
          <KioskThankYou onUnlock={() => undefined} />
        </Box>
      )}
    </>
  );
}
