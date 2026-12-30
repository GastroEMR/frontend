import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

/** The Referral List tab: the conversion summary, then the list, in one scrolling column. */
export const listPageSx: SxProps<Theme> = { flex: 1, minHeight: 0, overflowY: 'auto', display: 'grid', alignContent: 'start', gap: '16px', p: '16px' };
export const listHeadSx: SxProps<Theme> = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 12px' };
export const listTitleSx: SxProps<Theme> = { m: 0, fontSize: 15, fontWeight: 600, color: palette.neutral['80'] };
export const listNoteSx: SxProps<Theme> = { fontSize: 12, color: palette.neutral['60'] };
export const reachCellSx: SxProps<Theme> = { fontSize: 12, lineHeight: 1.5 };
export const subLineSx: SxProps<Theme> = { fontSize: 12, color: palette.text.secondary };

/** Inside an open referral: sections one under the other. */
export const detailSx: SxProps<Theme> = { display: 'grid', gap: '16px' };
export const detailRowSx: SxProps<Theme> = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' };
