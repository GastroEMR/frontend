import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

/** Full-viewport pale ground the card floats on — no navbar on a public page. */
export const registerPageSx: SxProps<Theme> = {
  minHeight: '100vh',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 2,
  backgroundColor: palette.secondary['10'],
};

export const registerCardSx: SxProps<Theme> = {
  width: '100%',
  maxWidth: '28rem',
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  padding: 4,
  borderRadius: '12px',
  backgroundColor: palette.solid.white,
  border: `1px solid ${palette.stroke['02']}`,
};

export const registerHeadingSx: SxProps<Theme> = {
  m: 0,
  fontSize: 22,
  fontWeight: 700,
  color: palette.text.primary,
};

export const registerSubtitleSx: SxProps<Theme> = {
  m: 0,
  mt: -1,
  fontSize: 14,
  lineHeight: 1.6,
  color: palette.text.secondary,
};

/** First/last name side by side, collapsing on narrow phones. */
export const nameRowSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
  gap: 2,
};

/* --- The thank-you state -------------------------------------------------- */

export const doneSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  textAlign: 'center',
  gap: 1.5,
  py: 2,
};

export const doneCheckSx: SxProps<Theme> = {
  fontSize: 48,
  color: palette.positive['70'],
};
