import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

const rowSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  p: '6px 8px',
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '6px',
  backgroundColor: palette.common.white,
  fontSize: 13,
  color: palette.neutral['80'],
};

export const builderSx: SxProps<Theme> = { display: 'grid', gap: '10px' };
export const builderListSx: SxProps<Theme> = { m: 0, p: 0, listStyle: 'none', display: 'grid', gap: '6px', '& > li': rowSx };
/** Name and what it is take the room; the buttons keep their size. */
export const builderNameSx: SxProps<Theme> = { flex: 1, minWidth: 0, display: 'grid', '& > span': { fontSize: 12, color: palette.neutral['60'] } };
export const builderNumberSx: SxProps<Theme> = { flex: 'none', width: 22, fontWeight: 600, color: palette.neutral['60'], fontVariantNumeric: 'tabular-nums' };
export const builderMovesSx: SxProps<Theme> = { flex: 'none', display: 'flex', gap: '4px' };
export const builderLockSx: SxProps<Theme> = { fontSize: 13, fontWeight: 500, color: palette.negative['70'] };
export const builderQuietSx: SxProps<Theme> = { fontSize: 12, color: palette.neutral['60'] };
