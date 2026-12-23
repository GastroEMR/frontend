import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../../theme/palette';
import type { SxObject } from '../../../../theme/sx';

/** First column of an orders table: the name as a link over one muted line. */
export const orderTitleSx: SxProps<Theme> = {
  fontSize: 14,
  fontWeight: 500,
  color: palette.primary.main,
  cursor: 'pointer',
  // Nothing to click on paper: the name prints as text, not a link.
  '@media print': { color: palette.text.primary },
};
export const orderSubSx: SxProps<Theme> = { fontSize: 12, color: palette.neutral['60'], mt: 0.25 };
/** The name/description column holds a fixed share of the sheet and wraps anywhere, so a long or
 * unbroken value cannot push the date, provider and status off the page (KAN-1943). */
export const orderTextCellSx: SxProps<Theme> = { '@media print': { width: '45%', overflowWrap: 'anywhere' } };
export const orderSearchSx: SxObject = { width: { xs: '100%', sm: '16rem' } };
export const orderFilterSx: SxProps<Theme> = { width: 160 };