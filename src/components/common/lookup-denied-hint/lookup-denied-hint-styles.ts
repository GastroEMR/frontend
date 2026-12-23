import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

export const lookupDeniedHintSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.75,
  mt: 0.5,
  fontSize: 12,
  lineHeight: '16px',
  color: palette.warning['70'],
};

/** The sentence the hint shows. */
export const lookupDeniedText = (thing: string) =>
  `You don't have access to ${thing}. You can still continue.`;
