import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

/** Every box below that clips on screen must unwind on paper, or the print sheet is one page. */
const printFlow = { '@media print': { display: 'block', height: 'auto', overflow: 'visible' } };

/**
 * The page owns the viewport height `AppLayout`'s <main> hands it: the rail
 * and the report head stay put and only the report body scrolls.
 */
export const pageSx: SxProps<Theme> = {
  height: '100%',
  px: { xs: 1, sm: 2 },
  py: { xs: 1, sm: 2 },
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  overflow: 'hidden',
  backgroundColor: palette.background.page,
  '@media print': { ...printFlow['@media print'], backgroundColor: palette.background.default },
};

/** Title on the left, the open report's controls on the right; wraps under the title when narrow. */
export const headSx: SxProps<Theme> = {
  flexShrink: 0,
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 1.5,
};

/** The slot `ReportHeaderActions` portals into. */
export const headActionsSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: 1,
  minWidth: 0,
  ml: 'auto',
  /*
   * On a phone the right-aligned wrap left a ragged stack of mismatched widths.
   * Below `sm` the controls take the full row as an even two-column grid: each
   * control (and a button directly inside its wrapper) fills its cell. `&&`
   * outranks the reports' own fixed widths on those wrappers.
   */
  '@media (max-width: 599.95px)': {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    width: '100%',
    ml: 0,
    '&& > *': { width: '100%', minWidth: 0 },
    // CustomButton wraps its <button> in a div, and Filter's badge adds one more layer.
    '&& > * > div, && button[data-variant]': { width: '100%' },
  },
  // One height across the row: the date picker runs 44px and the 13px selects ~37px
  // beside 38px buttons. `&&` outranks the picker's own `!important` height.
  '&& .MuiInputBase-root, && .MuiPickersInputBase-root': { height: '38px !important', minHeight: 38, boxSizing: 'border-box' },
  '&& .MuiPickersSectionList-root': { py: 0 },
  // Outline buttons take the selects' grey border here, so the row reads as one set of controls.
  '& button[data-variant="outline"]:not(:hover):not(:focus-visible)': { borderColor: palette.neutral['20'] },
};

export const titleSx: SxProps<Theme> = { fontSize: 20, fontWeight: 600, color: palette.text.primary, flexShrink: 0 };

/** Rail down the left from `md`, full height; below `md` the rail lives in a drawer and the report gets the page. */
export const bodySx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(13rem, 20%) minmax(0, 1fr)' },
  gridTemplateRows: 'minmax(0, 1fr)',
  gap: 2,
  ...printFlow,
};

const card = {
  border: `1px solid ${palette.stroke['02']}`,
  borderRadius: '8px',
  backgroundColor: palette.solid.white,
};

export const railSx: SxProps<Theme> = {
  ...card,
  display: { xs: 'none', md: 'flex' },
  flexDirection: 'column',
  gap: 0.5,
  p: 1,
  // A long catalogue scrolls inside the rail rather than being cut off.
  overflowY: 'auto',
};

/** The same catalogue inside the phone/tablet drawer. */
export const drawerRailSx: SxProps<Theme> = { display: 'flex', flexDirection: 'column', gap: 0.5, pb: 2 };

/** Opens the catalogue drawer; below `md` only. */
export const railToggleSx: SxProps<Theme> = { display: { md: 'none' }, color: palette.text.primary, ml: -1 };

export const railCaptionSx: SxProps<Theme> = {
  px: 1.5,
  py: 1,
  fontSize: 12,
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: palette.text.secondary,
};

/** Same selected-row language as the patient chart sidebar. */
export const railRowSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  px: 1.5,
  py: 0.875,
  fontSize: 13,
  fontWeight: 500,
  color: palette.text.primary,
  textDecoration: 'none',
  borderRadius: '6px',
  border: '1px solid transparent',
  '&:hover': { backgroundColor: palette.secondary['10'] },
  '&[aria-current="page"]': {
    borderColor: palette.primary.main,
    backgroundColor: palette.primary['00'],
    color: palette.primary['80'],
  },
};

/** Bare: the report's tiles and table card sit straight on the page background. */
export const paneSx: SxProps<Theme> = {
  minWidth: 0,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  // Every report's blank body cell reads "—" (total rows opt out in endOfYearArTotalRowSx).
  '& tbody td:empty::after': { content: '"—"' },
  '@media print': { display: 'block', height: 'auto', overflow: 'visible' },
};
