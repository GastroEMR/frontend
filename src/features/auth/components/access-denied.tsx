import { Box, Typography } from '@mui/material';
import { ACCESS_DENIED_MESSAGE } from '../../../api/client';
import { palette } from '../../../theme/palette';

/**
 * "Access Denied" over the API's own sentence, centred in whatever holds it —
 * the page area for a page the role does not grant, the dialog for an action
 * it refused. One component, so the two can never say it differently.
 */
export default function AccessDenied({ message = ACCESS_DENIED_MESSAGE }: { message?: string }) {
  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: 1,
        px: 2,
        py: 4,
      }}
    >
      <Typography component="h1" sx={{ fontSize: 22, fontWeight: 700, color: palette.text.primary }}>
        Access Denied
      </Typography>
      <Typography sx={{ fontSize: 15, lineHeight: 1.6, color: palette.text.secondary }}>
        {message}
      </Typography>
    </Box>
  );
}
