import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../../theme/palette';

/** Title and range line: pinned at the top of the Reports pane (the controls are in the page head). */
export const pinnedHeadSx: SxProps<Theme> = {
  flexShrink: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 0.5,
  pb: 1.5,
};

/**
 * Banner, stats, tabs and the open table fill the pane; the table takes what is left under the
 * tabs and scrolls its own rows (KAN-1821). The pane only scrolls on a screen too short for its floor.
 */
export const scrollBodySx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  display: 'flex',
  flexDirection: 'column',
  gap: 1.5,
  '@media print': { display: 'block', overflow: 'visible' },
};

/** Who and when, plus the counts, under the title. Wraps as a sentence. */
export const rangeLineSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 0.75,
  fontSize: 13,
  color: palette.text.secondary,
};

/** The open tab's table: all the space under the tabs, whatever the page size; rows scroll inside. */
export const tableSectionSx: SxProps<Theme> = {
  flex: '1 1 0',
  minHeight: 240,
  '@media print': { minHeight: 0 },
};

/** Rendered inside the table card (DataTable `header`), as on the design. */
export const sectionTitleSx: SxProps<Theme> = {
  fontSize: 16,
  fontWeight: 600,
  color: palette.neutral['80'],
};

/** Name over role, the two-line identity cell every list uses. */
export const employeeCellSx: SxProps<Theme> = {
  fontSize: 'inherit',
  fontWeight: 500,
  color: palette.text.primary,
};

export const employeeRoleSx: SxProps<Theme> = {
  fontSize: 12,
  color: palette.text.secondary,
};

/** Shifts with no clock-out: a warning band above the totals they distort. */
export const exceptionBannerSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 1.5,
  px: 2,
  py: 1.25,
  borderRadius: '8px',
  border: `1px solid ${palette.warning['02']}`,
  backgroundColor: palette.warning['01'],
  color: palette.warning['70'],
  fontSize: 13,
};

/* ------------------------------------------------------------------ print */

/**
 * The paper document: absent on screen, and the only thing on the page in
 * print. The live report is marked `data-no-print` — it is a scrolling,
 * column-hiding, one-page-at-a-time view, none of which survives a printer.
 */
export const printTotalsSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(0, 1fr))',
  gap: 1,
  border: `1px solid ${palette.neutral['20']}`,
  borderRadius: '4px',
  p: 1,
};

/* ------------------------------------------------------------------ drawer */

export const formGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
  gap: 2,
};

/**
 * Break start, break end and the total they imply.
 *
 * Three across only from `md`, and never in a column too narrow for the words
 * "Total Break (Minutes)" — below that the total takes its own line rather
 * than wrapping its label over two.
 */
export const breakRowSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 160px' },
  gap: 2,
};

/** The Export button's menu: CSV or paper. */
