import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

export const nameSx: SxProps<Theme> = {
  fontSize: 15,
  fontWeight: 500,
  color: palette.text.primary,
};

/** Second line under the submitted date. */
export const timeSubSx: SxProps<Theme> = {
  fontSize: 12,
  color: palette.text.secondary,
};

/** Long emails truncate inside their fixed column instead of widening it. */
export const truncateCellSx: SxProps<Theme> = {
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};

/** Every labelled row button is the Convert button's width, so the column lines up. */
export const LABELLED_BUTTON_WIDTH = 176;
export const labelledButtonStyle = { minWidth: LABELLED_BUTTON_WIDTH };
/** Labelled button + 8px gap + kebab (~27px) + the cell's 32px padding. */
export const ACTIONS_COLUMN_WIDTH = 248;

export const actionsCellSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: 1,
};
