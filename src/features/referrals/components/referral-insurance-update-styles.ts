import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

/** Field · from the fax · updating to; one column on a phone. */
export const updateGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: '9rem minmax(0, 1fr) minmax(0, 1fr)' },
  columnGap: 1.5,
  rowGap: 1.5,
  alignItems: 'start',
};

export const updateHeadSx: SxProps<Theme> = {
  display: { xs: 'none', sm: 'block' },
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: palette.text.secondary,
};

export const updateLabelSx: SxProps<Theme> = { pt: { sm: '10px' }, fontSize: 13, fontWeight: 600, color: palette.text.primary };

/** Under an updated value: it is not what the fax said. */
export const changedTagSx: SxProps<Theme> = { mt: 0.5, fontSize: 11, fontWeight: 600, color: palette.primary.main };
