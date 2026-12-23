import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../../theme/palette';

/* The billing sheets (invoice, receipt, statement), A4, black text on gray rules:
   the document's name centered over the letterhead, its facts in a rounded box, the
   tables gridded, and a summary strip of amounts last. html2canvas rasterizes them,
   so plain borders and fills only. */

const ink = palette.text.primary;
const grid = `1px solid ${palette.neutral['60']}`;

export const sheetHeadingSx: SxProps<Theme> = { fontSize: 24, fontWeight: 700, textAlign: 'center', color: ink, mt: 1, mb: 1.5 };

export const sheetCaptionSx: SxProps<Theme> = { fontSize: 12, fontWeight: 600, color: ink, mb: 0.5 };

export const sheetDetailsSx: SxProps<Theme> = {
  display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', columnGap: 3,
  mt: 1, mb: 2.5, px: 2, py: 1.5, border: `1px solid ${palette.neutral['20']}`, borderRadius: '8px', breakInside: 'avoid',
};

export const sheetDetailColumnSx: SxProps<Theme> = {
  display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 2, rowGap: 0.75, alignContent: 'start', fontSize: 11.5,
  '& .label': { textAlign: 'right', color: palette.text.secondary, whiteSpace: 'nowrap' },
  '& .value': { fontWeight: 700, color: ink, overflowWrap: 'anywhere' },
};

export const sheetSectionTitleSx: SxProps<Theme> = { ...sheetCaptionSx as object, mt: 2 };

export const sheetTableSx: SxProps<Theme> = {
  width: '100%', borderCollapse: 'collapse', fontSize: 11, color: ink, border: grid,
  '& th, & td': { border: grid, padding: '5px 7px', textAlign: 'left', verticalAlign: 'top' },
  '& thead th': { fontWeight: 700, backgroundColor: palette.neutral['10'] },
  '& .num': { textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' },
  '& .strong': { fontWeight: 600 },
  '& .muted': { color: palette.text.secondary, fontSize: 10 },
  // A row split across a page break loses half its numbers to the fold.
  '& tr': { breakInside: 'avoid' },
  '& thead': { display: 'table-header-group' },
};

export const sheetTotalLineSx: SxProps<Theme> = {
  display: 'flex', justifyContent: 'flex-end', gap: 6, width: '60%', ml: 'auto', px: 0.75, py: 0.75,
  fontSize: 11.5, fontWeight: 700, color: ink, fontVariantNumeric: 'tabular-nums', borderBottom: grid,
};

export const sheetSummarySx = (count: number): SxProps<Theme> => ({
  display: 'grid', gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`, width: `${Math.min(100, count * 22)}%`, mx: 'auto', mt: 3,
  border: `1px solid ${palette.neutral['20']}`, borderRadius: '8px', overflow: 'hidden', breakInside: 'avoid',
});

export const sheetSummaryCellSx = (grand: boolean): SxProps<Theme> => ({
  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.25, px: 1, py: 1,
  borderLeft: `1px solid ${palette.neutral['20']}`, '&:first-of-type': { borderLeft: 0 },
  backgroundColor: grand ? palette.neutral['05'] : palette.solid.white,
  '& .label': { fontSize: 11, color: palette.text.secondary },
  '& .value': { fontSize: grand ? 15 : 13, fontWeight: 700, color: ink, fontVariantNumeric: 'tabular-nums' },
});

export const sheetThanksSx: SxProps<Theme> = {
  mt: 3, pt: 1, textAlign: 'center', fontSize: 10.5, color: palette.text.secondary, borderTop: `1px solid ${palette.neutral['20']}`,
};
