import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';
import { tileSliderSx } from '../../../components/common/stat-tiles/stat-tiles-styles';

export const endOfYearArTableSx = {
  '& .MuiTableCell-root': {
    px: 1.5,
    py: 1.25,
    borderBottom: `1px solid ${palette.neutral['10']}`,
  },
  '& .MuiTableHead-root .MuiTableCell-root': {
    backgroundColor: palette.stroke['02'],
    color: palette.neutral['70'],
    fontSize: 12,
    fontWeight: 600,
    lineHeight: 1.4,
    whiteSpace: 'nowrap',
  },
  // Every report reads from the left: headers and values alike.
  '& .MuiTableHead-root tr:first-of-type .MuiTableCell-root': {
    textAlign: 'left',
    fontSize: 13,
    color: palette.neutral['80'],
  },
  '& .MuiTableHead-root tr:first-of-type .MuiTableCell-root:first-of-type': {
    borderRight: `1px solid ${palette.neutral['10']}`,
  },
  '& .MuiTableBody-root .MuiTableCell-root': {
    color: palette.text.primary,
    fontSize: 13,
    textAlign: 'left',
  },
  '& .MuiTableBody-root tr:last-of-type .MuiTableCell-root': {
    borderBottom: 0,
  },
} satisfies SxProps<Theme>;

export const endOfYearArPageSx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
};

/** Tiles in a row from `md`; a swipeable one-row slider below it, so the table keeps the screen. */
export const endOfYearArSummarySx = (columns = 5): SxProps<Theme> => ({
  ...(tileSliderSx(columns) as object),
  gap: { xs: 1.5, md: 2 },
});

export const endOfYearArSummaryItemSx: SxProps<Theme> = {
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 0.25,
  px: 1.5,
  py: 1,
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '8px',
  backgroundColor: palette.solid.white,
};

export const endOfYearArSummaryLabelSx: SxProps<Theme> = {
  fontSize: 13,
  color: palette.text.primary,
};

export const endOfYearArSummaryValueSx: SxProps<Theme> = {
  fontSize: 16,
  fontWeight: 500,
  color: palette.text.primary,
};

export const endOfYearArTitleSx: SxProps<Theme> = {
  flexShrink: 0,
  fontSize: 16,
  fontWeight: 600,
  color: palette.neutral['80'],
};

export const endOfYearArFilterGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: 1.5,
  '& > *': { minWidth: 0 },
};

export const endOfYearArTotalRowSx: SxProps<Theme> = {
  '& .MuiTableCell-root': {
    backgroundColor: palette.stroke['02'],
    borderTop: `2px solid ${palette.neutral['30']}`,
    color: palette.text.primary,
    fontWeight: 700,
  },
  '& .MuiTableCell-root:empty::after': { content: 'none' },
};
/** The A/R activity table's group header: a rule between Month To Date and Year To Date. */
export const arActivityTableSx = {
  '& .MuiTableHead-root tr:first-of-type .MuiTableCell-root:not(:last-of-type)': {
    borderRight: `1px solid ${palette.neutral['10']}`,
  },
};
/** A count report's filter panel: two columns once it holds more than a handful of filters. */
export const countReportFilterGridSx = (columns: number): SxProps<Theme> => ({
  display: 'grid',
  gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
  gap: 1.5,
  '& > *': { minWidth: 0 },
});

/** A sized count-report column: wraps within its width instead of stretching the table. */
export const countReportCellSx = (width: number): SxProps<Theme> => ({ width, whiteSpace: 'normal' });

/** The General page's tab row: tabs on the left, the open report's Total Count on the right. */
export const countReportTabRowSx: SxProps<Theme> = {
  flexShrink: 0,
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1.5,
};

/** `ml: auto` keeps it on the right even when the tab row wraps it onto its own line (phones). */
export const countReportTotalSx: SxProps<Theme> = { ml: 'auto', fontSize: 14, fontWeight: 600, color: palette.text.primary };
