import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

/** What the patient asked for, above the slot picker. */
export const requestBoxSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 1,
  p: 1.5,
  borderRadius: '8px',
  backgroundColor: palette.informative['01'],
  border: `1px solid ${palette.informative['30']}`,
};
