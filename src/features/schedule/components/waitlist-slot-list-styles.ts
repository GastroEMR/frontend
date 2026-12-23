import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';
import { thinScrollbarSx } from '../../../theme/scrollbar';

/** Same panel, chip and colours as the booking form's `SlotPicker`. */
export const panelSx = {
  backgroundColor: palette.neutral['05'],
  borderRadius: '12px',
  px: 1.5,
  pb: 1.5,
  maxHeight: 340,
  overflowY: 'auto',
  ...thinScrollbarSx,
} as const;

export const dayHeaderSx = {
  position: 'sticky',
  top: 0,
  zIndex: 1,
  display: 'flex',
  alignItems: 'baseline',
  gap: 0.75,
  pt: 1.5,
  pb: 1,
  backgroundColor: palette.neutral['05'],
} as const;

export const slotGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' },
  gap: 1,
} as const;

export const slotChipSx = (active: boolean): SxProps<Theme> => ({
  cursor: 'pointer',
  // A native button does not take the app font on its own.
  fontFamily: 'inherit',
  fontSize: 13,
  fontWeight: active ? 600 : 500,
  minHeight: 48,
  width: '100%',
  minWidth: 0,
  py: 0.5,
  px: 1,
  borderRadius: '8px',
  textAlign: 'center',
  backgroundColor: active ? palette.primary.main : palette.solid.white,
  color: active ? palette.solid.white : palette.text.primary,
  border: `1px solid ${active ? palette.primary.main : palette.neutral['10']}`,
  transition: 'border-color 120ms ease, background-color 120ms ease',
  '&:hover': { borderColor: active ? palette.primary.main : palette.primary['40'] },
  '&:focus-visible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: '2px' },
});

export const slotPlaceSx = (active: boolean) => ({
  display: 'block',
  fontSize: 11,
  fontWeight: 400,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  color: active ? palette.solid.white : palette.text.secondary,
});

export const emptyStateSx = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 0.75,
  py: 4,
  px: 2,
  textAlign: 'center',
  fontSize: 13,
  color: palette.text.secondary,
} as const;

export const pickedStripSx = {
  mt: 1.5,
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  px: 1.5,
  py: 1,
  borderRadius: '8px',
  fontSize: 13,
  color: palette.text.primary,
  backgroundColor: palette.primary['00'],
  border: `1px solid ${palette.primary['20']}`,
} as const;

export const countChipSx = {
  px: 1,
  py: 0.25,
  borderRadius: '999px',
  fontSize: 12,
  fontWeight: 600,
  color: palette.primary.main,
  backgroundColor: palette.primary['00'],
  whiteSpace: 'nowrap',
} as const;
