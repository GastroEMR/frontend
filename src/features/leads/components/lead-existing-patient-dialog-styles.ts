import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

export const existingBodySx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  pt: 0.5,
  minWidth: 0,
};

export const existingLeadLineSx: SxProps<Theme> = {
  m: 0,
  fontSize: 14,
  lineHeight: 1.5,
  color: palette.text.secondary,
};

/** One chart the lead might already be: labelled facts left, the decision right. */
export const matchCardSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 2,
  p: 2,
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '8px',
};

/** Patient / DOB / MRN across the top, Phone under Patient. Values never
    wrap — the grid keeps its content width and the buttons sit beside it. */
export const matchGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: 'repeat(3, max-content)',
  columnGap: 2.5,
  rowGap: 1.5,
};

export const matchLabelSx: SxProps<Theme> = {
  fontSize: 13,
  color: palette.text.secondary,
  mb: 0.25,
};

export const matchValueSx: SxProps<Theme> = {
  fontSize: 14,
  fontWeight: 500,
  color: palette.text.primary,
  whiteSpace: 'nowrap',
};

export const existingActionsSx: SxProps<Theme> = {
  display: 'flex',
  justifyContent: 'flex-end',
  alignItems: 'center',
  gap: 1.5,
  pt: 0.5,
};
