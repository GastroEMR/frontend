import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

/** The collapse control: a small round button straddling the panel's right edge at mid-height. */
export const pullTabSx: SxProps<Theme> = {
  position: 'absolute',
  top: '50%',
  right: -12,
  zIndex: 1,
  transform: 'translateY(-50%)',
  width: 24,
  height: 24,
  borderRadius: '50%',
  backgroundColor: palette.solid.white,
  border: `1px solid ${palette.neutral['10']}`,
  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: palette.neutral['60'],
  '&:hover, &.Mui-focusVisible': { color: palette.primary.main, borderColor: palette.primary.main },
};
