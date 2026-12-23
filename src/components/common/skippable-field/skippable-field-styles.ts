import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

/** Label row: the label (and any badge the caller adds), "Skip & add note" at the far end. */
export const skipLabelRowSx: SxProps<Theme> = {
  display: 'flex', alignItems: 'flex-start', gap: 1,
};

export const skipLinkSx: SxProps<Theme> = {
  ml: 'auto', mb: 1, p: 0, border: 'none', background: 'none', cursor: 'pointer',
  fontSize: 13, lineHeight: '133%', color: palette.primary['50'], whiteSpace: 'nowrap',
  '&:hover': { textDecoration: 'underline' },
};

export const noteActionSx: SxProps<Theme> = { p: 0.25, color: palette.text.secondary };
