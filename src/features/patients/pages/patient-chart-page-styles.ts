import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

export const chartPageSx: SxProps<Theme> = {
  px: { xs: 1, sm: 2 },
  py: { xs: 1, sm: 2 },
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  height: '100%',
  minHeight: 0,
  // Stacked below md the banner leaves the body too little height, so the page itself scrolls there.
  overflowY: { xs: 'auto', md: 'visible' },
  backgroundColor: palette.background.page,
  // Paper is white and as tall as the section, not the viewport.
  '@media print': { height: 'auto', p: 0, backgroundColor: palette.background.default },
};


/** Loading / error / not-found: centred, never a blank page. */
export const chartStateSx: SxProps<Theme> = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 1.5,
};
