import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';
import type { SxObject } from '../../../theme/sx';

/** Layout tokens every list page (leads, patients, …) shares: toolbar → table → footer. */

export const listPageSx: SxProps<Theme> = {
  px: { xs: 1, sm: 2 },
  py: { xs: 1, sm: 2 },
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  minHeight: 0,
};

/** One band: the page's own controls left, search → filters → actions right. */
export const listToolbarSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1.5,
  flexShrink: 0,
};

export const listToolbarActionsSx: SxObject = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: 1.5,
  flex: { xs: '1 1 100%', md: '0 1 auto' },
  minWidth: 0,
};

/** `minWidth: 0` so the table scrolls in its frame, not the page sideways. */
export const listTableRegionSx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  minWidth: 0,
  mt: 1.5,
};

export const listFilterPopoverPaperSx: SxProps<Theme> = {
  mt: 1,
  width: 320,
  maxWidth: 'calc(100vw - 32px)',
  borderRadius: '10px',
  border: `1px solid ${palette.neutral['10']}`,
  boxShadow: '0px 8px 24px rgba(0, 0, 0, 0.12)',
};

/** A small action menu hung off a button (Export, Schedule Appointment): the popover chrome, sized to its items. */
export const actionMenuPaperSx: SxProps<Theme> = {
  ...(listFilterPopoverPaperSx as object),
  width: 'auto',
  minWidth: 180,
  mt: 0.5,
  '& .MuiMenuItem-root': { fontSize: 14, gap: 1.5 },
};

/* The Filters popover's own chrome: a scrolling body of headed groups over a
   pinned Clear/Done bar. `FilterGroup` renders one group. */

export const listFilterPanelBodySx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  px: 2,
  '& > *:last-of-type': { borderBottom: 'none' },
};

export const filterGroupSx: SxProps<Theme> = {
  py: 1.5,
  borderBottom: `1px solid ${palette.divider}`,
};

export const filterGroupTitleSx: SxProps<Theme> = {
  mb: 0.75,
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: palette.text.secondary,
};

export const listFilterPanelFooterSx: SxProps<Theme> = {
  flexShrink: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1,
  px: 2,
  py: 1.25,
  borderTop: `1px solid ${palette.divider}`,
  backgroundColor: palette.background.default,
};

export const listEmptyStateSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 0.75,
  py: 3,
};

export const listEmptyTitleSx: SxProps<Theme> = {
  fontSize: 16,
  fontWeight: 600,
  color: palette.text.primary,
};

export const listEmptyTextSx: SxProps<Theme> = {
  fontSize: 14,
  color: palette.text.secondary,
  whiteSpace: 'normal',
};

/* print — a print-only document: hidden on screen, the only thing on paper. */
export const printSheetSx: SxProps<Theme> = {
  display: 'none',
  '@media print': { display: 'block', color: palette.neutral['80'] },
};

export const printTableSx: SxProps<Theme> = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: 11,
  '& th, & td': {
    border: `1px solid ${palette.neutral['20']}`,
    padding: '4px 6px',
    textAlign: 'left',
    verticalAlign: 'top',
  },
  '& th': { fontWeight: 600, backgroundColor: palette.neutral['05'] },
  '& .num': { textAlign: 'center' },
  /* Values only. A heading like "Expected End" held on one line sets a
     minimum width per column, and twelve of those push the table past the
     sheet's right margin; the figures underneath are short enough that they
     never needed the rule. */
  '& td.num': { whiteSpace: 'nowrap' },
  // A row split across a page break loses half its numbers to the fold.
  '& tr': { breakInside: 'avoid' },
  '& thead': { display: 'table-header-group' },
};
