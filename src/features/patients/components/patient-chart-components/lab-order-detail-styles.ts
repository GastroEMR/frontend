import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../../theme/palette';

export const labDetailSx: SxProps<Theme> = { display: 'flex', flexDirection: 'column', gap: 1.5, flex: 1, minHeight: 0 };

export const labDetailNavSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  flexWrap: 'wrap',
  gap: 1,
};

export const labDetailTitleSx: SxProps<Theme> = { display: 'flex', alignItems: 'center', gap: 0.5 };
export const labDetailNameSx: SxProps<Theme> = { fontSize: 15, fontWeight: 600, color: palette.neutral['80'] };
export const labDetailCountSx: SxProps<Theme> = { fontSize: 12, color: palette.neutral['40'], ml: 0.5 };

/** Report / Requisition — underlined tabs on the right. */
export const labDetailTabsSx: SxProps<Theme> = {
  minHeight: 36,
  '& .MuiTab-root': { minHeight: 36, py: 0.5, px: 1.5, textTransform: 'none', fontSize: 14, color: palette.neutral['60'] },
  '& .Mui-selected': { color: `${palette.primary.main} !important`, fontWeight: 500 },
  '& .MuiTabs-indicator': { backgroundColor: palette.primary.main },
};

export const labDetailCardSx: SxProps<Theme> = {
  p: 2.5,
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '8px',
  backgroundColor: palette.neutral['00'],
  overflow: 'auto',
};

/** Two columns of "label  value" rows, both left-aligned beside each other. */
export const labKvGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
  columnGap: 2.5,
  rowGap: 0.5,
  pb: 2,
  borderBottom: `1px solid ${palette.neutral['10']}`,
};

// A fixed label track, so every value in a column starts at the same x.
export const labKvRowSx: SxProps<Theme> = { display: 'grid', gridTemplateColumns: '130px minmax(0, 1fr)', alignItems: 'baseline', columnGap: 1.5, py: 0.25 };
export const labKvLabelSx: SxProps<Theme> = { fontSize: 14, color: palette.neutral['60'] };
export const labKvValueSx: SxProps<Theme> = { fontSize: 14, color: palette.neutral['80'], overflowWrap: 'anywhere' };

export const labSectionTitleSx: SxProps<Theme> = { fontSize: 14, fontWeight: 600, color: palette.neutral['80'], mt: 2 };
export const labSectionMetaSx: SxProps<Theme> = { fontSize: 12, color: palette.neutral['60'], mt: 0.25 };
export const labBodyTextSx: SxProps<Theme> = { fontSize: 14, color: palette.neutral['60'], mt: 1 };

export const labResultsSx: SxProps<Theme> = { mt: 1 };
export const labAbnormalSx: SxProps<Theme> = { color: palette.negative.main, fontWeight: 600 };

/** "No report yet" — dashed box, clock over the sentence. */
export const labNoReportSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 1,
  py: 4,
  border: `1px dashed ${palette.neutral['20']}`,
  borderRadius: '8px',
  fontSize: 14,
  color: palette.neutral['60'],
};

export const labZoomSx: SxProps<Theme> = { display: 'flex', alignItems: 'center', gap: 0.75, fontSize: 12, color: palette.neutral['60'] };
export const labZoomButtonSx: SxProps<Theme> = { p: 0.25, border: `1px solid ${palette.neutral['20']}`, borderRadius: '4px' };
