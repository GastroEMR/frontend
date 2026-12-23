import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

export const rejectBodySx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
};

/** Reference ui-alert, warning severity: tinted banner with a thick left edge. */
export const rejectAlertSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: '8px',
  p: '8px 10px',
  border: `1px solid ${palette.warning['70']}`,
  borderLeftWidth: '3px',
  borderRadius: '4px',
  backgroundColor: palette.warning['01'],
  color: palette.warning['70'],
  '& p': { m: 0, fontSize: 14, lineHeight: 1.43, color: palette.secondary['80'] },
};

/** One tight group at the right-hand end — the reference's action row. */
export const rejectActionsSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  flexWrap: 'nowrap',
  gap: '8px',
  pt: '4px',
};
