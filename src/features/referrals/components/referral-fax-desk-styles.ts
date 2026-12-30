import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

/** The strip under the fax header: bucket, owner and work-by day side by side. */
export const deskStripSx: SxProps<Theme> = {
  flex: 'none',
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'flex-end',
  gap: '10px 14px',
  p: '10px 16px',
  borderBottom: `1px solid ${palette.neutral['10']}`,
  backgroundColor: palette.secondary['10'],
  '& > div': { flex: '0 1 190px', minWidth: 150 },
};

export const deskNoteSx: SxProps<Theme> = { flex: '1 1 100% !important', fontSize: 12, color: palette.neutral['60'] };
export const deskLockSx: SxProps<Theme> = { flex: '1 1 100% !important', fontSize: 13, fontWeight: 500, color: palette.negative['70'] };

/** The owner and day on a queue card. */
export const deskLineSx: SxProps<Theme> = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', mt: '4px', fontSize: 11, color: palette.neutral['60'] };

export const bucketRowSx: SxProps<Theme> = { flex: 'none', display: 'grid', gap: '6px', p: '0 10px 10px' };
export const bucketChipsSx: SxProps<Theme> = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' };
export const bucketLabelSx: SxProps<Theme> = { fontSize: 11, fontWeight: 600, color: palette.neutral['60'] };
export const bucketAddSx: SxProps<Theme> = { display: 'flex', alignItems: 'flex-start', gap: '6px', '& > :first-of-type': { flex: 1, minWidth: 0 } };

/** Fax types: one row per type, its bucket and its team side by side. */
export const faxTypesSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: 'minmax(9rem, 1fr) 1fr 1fr',
  alignItems: 'center',
  gap: '8px 12px',
  fontSize: 14,
  color: palette.neutral['80'],
  '& > p': { gridColumn: '1 / -1', m: 0, fontSize: 12, color: palette.neutral['60'] },
  '& > [role="columnheader"]': { fontSize: 12, fontWeight: 600, color: palette.neutral['60'] },
};
