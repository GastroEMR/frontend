import { useState, type MouseEvent } from 'react';
import { Box, IconButton, Menu, MenuItem, Typography } from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { MaterialSymbol, UserAvatar } from '../../../components/common';
import { palette } from '../../../theme/palette';
import { clearSession, getSession } from '../../auth/auth-storage';
import { PATIENT_AUTH_PREFIX } from '../../auth/auth-paths';
import { getPatientPortalProfileAvatarRetrieveUrl } from '../../../sdk/patient-portal';
import { usePatientProfile } from '../profile/hooks/use-patient-profile';
import { unregisterPushDevice } from '../../../hooks/use-push-registration';
import { patientPortalNotificationsDevicesUnregisterCreate } from '../../../sdk/patient-portal';
import { PORTAL_ROOT_PATH } from './patient-portal-nav';
import PatientPortalBell from './patient-portal-bell';
import PatientPortalSwitcher from './patient-portal-switcher';
import {
  iconButtonSx,
  topBarLogoSx,
  topBarSx,
  topBarToolsSx,
} from './patient-portal-layout-styles';

interface PatientPortalTopBarProps {
  /** Shown below `sm` only — the styles hide it above that. */
  onToggleNav: () => void;
  isNavOpen: boolean;
}

/** The portal's top bar: menu, logo, notifications (`PatientPortalBell`), account. */
export default function PatientPortalTopBar({
  onToggleNav,
  isNavOpen,
}: PatientPortalTopBarProps) {
  const navigate = useNavigate();
  const user = getSession();
  // The session payload carries no photo; the profile read does, and it is the
  // same query the Profile screen holds, so this costs nothing once cached.
  const { profile } = usePatientProfile();
  const [accountAnchor, setAccountAnchor] = useState<HTMLElement | null>(null);

  const signOut = async () => {
    setAccountAnchor(null);
    // While the token is still good: stop pushes reaching this browser for
    // whoever uses it next. Never throws, so sign-out always completes.
    await unregisterPushDevice(patientPortalNotificationsDevicesUnregisterCreate);
    clearSession();
    navigate(`${PATIENT_AUTH_PREFIX}/login`, {
      replace: true,
      state: { notice: 'You have been signed out.' },
    });
  };

  return (
    <Box component="header" sx={topBarSx}>
      <IconButton
        onClick={onToggleNav}
        aria-label="Show navigation"
        aria-expanded={isNavOpen}
        sx={{ ...iconButtonSx, display: { xs: 'inline-flex', sm: 'none' } }}
      >
        <MaterialSymbol name="menu" size={22} />
      </IconButton>

      {/*
        The practice's own mark. The alt text IS the link's accessible name —
        "GastroEMR" reads better than "Home" for a logo that returns you
        to it, and a screen reader announces it as a link either way.
      */}
      <Box component={RouterLink} to={PORTAL_ROOT_PATH} sx={topBarLogoSx}>
        {/* Its size up front (335×68 at 32px tall), so the bar never shifts when the file lands. */}
        <img src={`${import.meta.env.BASE_URL}gastroemr-logo.svg`} alt="GastroEMR" width={158} height={32} />
      </Box>

      <Box sx={topBarToolsSx}>
        {/* Left of the bell, and self-hiding: only a guarantor can reach more
            than one record, so for everybody else this renders nothing at all
            and the bar is unchanged. */}
        <PatientPortalSwitcher />

        <PatientPortalBell />

        <IconButton
          onClick={(event: MouseEvent<HTMLElement>) => setAccountAnchor(event.currentTarget)}
          aria-label={`Account menu for ${user?.full_name ?? 'your account'}`}
          aria-haspopup="menu"
          sx={{ p: 0.5 }}
        >
          <UserAvatar
            path={profile?.avatar_url ? getPatientPortalProfileAvatarRetrieveUrl() : null}
            version={profile?.avatar_url}
            firstName={user?.first_name ?? ''}
            lastName={user?.last_name ?? ''}
            size={30}
          />
        </IconButton>

        <Menu
          anchorEl={accountAnchor}
          open={accountAnchor !== null}
          onClose={() => setAccountAnchor(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{ paper: { sx: { minWidth: 220, mt: 1 } } }}
        >
          {/* Who you are signed in as — a portal on a shared home computer is
              the case this answers, and it is the one the design worries about. */}
          <Box sx={{ px: 2, py: 1.25, borderBottom: `1px solid ${palette.neutral['10']}` }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600, color: palette.text.primary }}>
              {user?.full_name || 'Signed in'}
            </Typography>
            <Typography sx={{ fontSize: 12, color: palette.text.secondary }}>
              {user?.email}
            </Typography>
          </Box>

          <MenuItem
            component={RouterLink}
            to="/patient/profile"
            onClick={() => setAccountAnchor(null)}
            sx={{ gap: 1.5, fontSize: 14 }}
          >
            <MaterialSymbol name="person" size={18} />
            Profile
          </MenuItem>

          <MenuItem onClick={signOut} sx={{ gap: 1.5, fontSize: 14 }}>
            <MaterialSymbol name="logout" size={18} />
            Sign out
          </MenuItem>
        </Menu>
      </Box>
    </Box>
  );
}
