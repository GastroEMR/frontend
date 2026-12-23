import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

export const statPillSx: SxProps<Theme> = {
  px: '6px',
  borderRadius: '2px',
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: '0.04em',
  color: palette.negative['70'],
  backgroundColor: palette.negative['01'],
  whiteSpace: 'nowrap',
};

export const agentPillSx: SxProps<Theme> = { display: 'inline-flex', alignItems: 'center', gap: '4px' };
