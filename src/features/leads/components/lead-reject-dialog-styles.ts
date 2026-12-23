import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

export const rejectBodySx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  pt: 0.5,
  minWidth: 0,
};

/** Who is being rejected, stated above the reason that will be recorded. */
export const rejectLeadLineSx: SxProps<Theme> = {
  m: 0,
  fontSize: 14,
  lineHeight: 1.5,
  color: palette.text.secondary,
};

export const rejectActionsSx: SxProps<Theme> = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: 1,
  pt: 0.5,
};
