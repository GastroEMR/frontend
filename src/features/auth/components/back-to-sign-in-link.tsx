import { Typography } from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import { palette } from '../../../theme/palette';

interface BackToSignInLinkProps {
  onClick: () => void;
}

/**
 * "‹ Back to sign in" text link, rendered above an auth step's heading via
 * `AuthLayout`'s `backLink` slot. Presentational — the page owns navigation.
 *
 * A button rather than an anchor: the destination is a client route reached
 * through the router, so there is no href to hand the browser.
 */
export default function BackToSignInLink({ onClick }: BackToSignInLinkProps) {
  return (
    <Typography
      component="button"
      type="button"
      onClick={onClick}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.5,
        background: 'none',
        border: 'none',
        cursor: 'pointer',
        p: 0,
        fontFamily: 'inherit',
        fontSize: '14px',
        fontWeight: 500,
        color: palette.text.secondary,
        '&:hover': { color: palette.text.primary },
      }}
    >
      <ChevronLeftIcon sx={{ fontSize: 18 }} />
      Back to sign in
    </Typography>
  );
}
