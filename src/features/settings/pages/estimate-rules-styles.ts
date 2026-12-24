import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

/** One sheet that scrolls, with the save bar always in reach. */
export const sheetSx: SxProps<Theme> = {
  flex: 1, minHeight: 0, mt: 1.5, display: 'flex', flexDirection: 'column', backgroundColor: palette.common.white,
  border: `1px solid ${palette.neutral['10']}`, borderRadius: '12px', overflow: 'hidden',
};
export const scrollSx: SxProps<Theme> = { flex: 1, minHeight: 0, overflow: 'auto', px: { xs: 2, md: 3 } };
/** A rule on the left with why it matters, its controls on the right; stacked on a narrow screen. */
export const sectionSx: SxProps<Theme> = {
  display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(220px, 300px) minmax(0, 640px)' }, gap: { xs: 1.5, md: 5 }, py: 3,
  '& + &': { borderTop: `1px solid ${palette.neutral['10']}` },
};
export const headingSx = { fontSize: 15, fontWeight: 600, color: palette.neutral['80'] } as const;
export const quietSx = { fontSize: 13, lineHeight: 1.5, color: palette.neutral['60'] } as const;
export const rowSx: SxProps<Theme> = { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 1.5 };
export const matrixSx: SxProps<Theme> = {
  width: '100%', borderCollapse: 'collapse', fontSize: 14, color: palette.neutral['80'],
  '& th, & td': { py: 1, px: 1, textAlign: 'center', borderBottom: `1px solid ${palette.neutral['10']}` },
  '& th': { fontSize: 13, fontWeight: 600, color: palette.neutral['60'] },
  '& th:first-of-type, & td:first-of-type': { textAlign: 'left', pl: 0, fontWeight: 500 },
  '& tr:last-of-type td': { borderBottom: 0 },
};
export const footSx: SxProps<Theme> = {
  display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 1.5, px: { xs: 2, md: 3 }, py: 1.5,
  borderTop: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.common.white,
};
