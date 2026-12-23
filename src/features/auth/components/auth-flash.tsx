import { Box } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import { palette } from '../../../theme/palette';

interface AuthFlashProps {
  /** Empty or undefined renders nothing, so callers need no guard of their own. */
  message?: string;
  /** `success` for a confirmation (a new code was sent); errors are the default. */
  tone?: 'error' | 'success';
}

/**
 * The banner an auth step reports its failure in, sitting above the form.
 *
 * A flash rather than a toast, because a sign-in failure is about the form the
 * user is still looking at: it has to stay put while they fix the field, and a
 * snackbar that slides away after four seconds takes the reason with it —
 * often before someone has finished reading which of the two fields was wrong.
 *
 * `role={ok ? 'status' : 'alert'}` so a screen reader announces it; the message replaces the
 * previous one in place rather than stacking.
 */
export default function AuthFlash({ message, tone = 'error' }: AuthFlashProps) {
  if (!message) return null;
  const ok = tone === 'success';
  const Icon = ok ? CheckCircleOutlineIcon : ErrorOutlineIcon;

  return (
    <Box
      role={ok ? 'status' : 'alert'}
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1,
        mb: 2,
        p: 1.5,
        borderRadius: '8px',
        backgroundColor: ok ? palette.positive['01'] : palette.negative['01'],
        border: `1px solid ${ok ? palette.positive['05'] : palette.negative['05']}`,
        fontSize: '14px',
        lineHeight: 1.5,
        color: ok ? palette.positive['70'] : palette.negative['70'],
      }}
    >
      <Icon sx={{ fontSize: 18, flexShrink: 0, mt: '1px' }} />
      {message}
    </Box>
  );
}
