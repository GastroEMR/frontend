import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

export const pageSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  overflow: 'hidden',
};

/** One band, like every screen: tabs left, actions right, no rule below. */
export const pageHeadSx: SxProps<Theme> = {
  flex: 'none',
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '12px',
  minHeight: '3.875rem',
  p: { xs: '10px 12px', md: '12px 20px' },
};

/** The header's buttons travel as one group: right-aligned, and kept on one line when they wrap below the tabs. */
export const pageActionsSx: SxProps<Theme> = {
  ml: 'auto',
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
};

/** One card, two (or three) panes divided by hairlines — not separate cards. */
export const shellSx: SxProps<Theme> = (theme) => ({
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  m: '8px 20px 20px',
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '12px',
  backgroundColor: palette.common.white,
  overflow: 'hidden',
  // Phones: the panes stack, so the card itself scrolls. Tablets keep them side by side, each pane scrolling on its own.
  [theme.breakpoints.down('sm')]: { m: '0 8px 8px', overflowY: 'auto' },
});

/** Phones: no room for both, so it is the list or the open record (with a Back bar), never the two stacked. */
export const backBarSx: SxProps<Theme> = (theme) => ({
  display: 'none',
  [theme.breakpoints.down('sm')]: {
    display: 'flex',
    flex: 'none',
    p: '6px 8px',
    borderBottom: `1px solid ${palette.neutral['10']}`,
    backgroundColor: palette.secondary['10'],
  },
});

export const colsSx =
  (withInfo: boolean, open: boolean): SxProps<Theme> =>
  (theme) => ({
    flex: 1,
    minHeight: 0,
    display: 'grid',
    gridTemplateColumns: withInfo ? '26rem minmax(0, 1fr) 24rem' : '26rem minmax(0, 1fr)',
    '@media (max-width: 1440px)': {
      gridTemplateColumns: '22rem minmax(0, 1fr)',
      '& > aside[aria-label="Referral information"]': { display: 'none' },
    },
    // Below sm one pane at a time: the rail until a record is opened, then the record alone.
    [theme.breakpoints.down('sm')]: {
      flex: 'none',
      display: 'flex',
      flexDirection: 'column',
      '& > aside': { display: open ? 'none' : undefined, flex: 'none', borderRight: 'none' },
      '& > main': { display: open ? undefined : 'none', flex: 'none', minHeight: '70vh' },
    },
  });
