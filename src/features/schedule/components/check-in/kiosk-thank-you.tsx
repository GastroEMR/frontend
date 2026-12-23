import { Box, Typography } from '@mui/material';
import { palette } from '../../../../theme/palette';
import KioskExitButton from './kiosk-exit-button';

/**
 * What the patient sees once there is nothing left to sign: hand the device
 * back, and only the staff PIN goes further. The signing flow ends on it, and
 * a reload in kiosk mode lands on it again (KAN-1907) — the same screen either way.
 */
export default function KioskThankYou({ onUnlock }: { onUnlock: () => void }) {
  return (
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 3, textAlign: 'center' }}>
      <Box>
        <Typography sx={{ fontSize: 34, fontWeight: 700, color: palette.text.primary, mb: 1 }}>Thank you</Typography>
        <Typography sx={{ fontSize: 20, color: palette.text.secondary }}>Please hand the device back to the staff.</Typography>
      </Box>
      <KioskExitButton label="Staff: unlock" onExit={onUnlock} />
    </Box>
  );
}
