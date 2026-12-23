import type React from 'react';
import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

/**
 * CustomButton overrides for this screen: the shared heights — 38px (md) /
 * 32px (sm), as on every other screen — flat, no shadow, no hover lift.
 * Passed through CustomButton's `sx`, which merges after its state styles.
 */
export const buttonMd: React.CSSProperties = {
  height: 38,
  fontSize: 14,
  padding: '0 10px',
  borderRadius: '4px',
  boxShadow: 'none',
  minWidth: 'auto',
  transform: 'none',
  gap: '6px',
};

export const buttonSm: React.CSSProperties = {
  height: 32,
  fontSize: 13,
  padding: '0 8px',
  borderRadius: '4px',
  boxShadow: 'none',
  minWidth: 'auto',
  transform: 'none',
  gap: '4px',
};

export const buttonSmIconOnly: React.CSSProperties = {
  ...buttonSm,
  width: 32,
  padding: 0,
};

/** Reference avatar: soft brand tint, semibold initials (28px sm / 34px md). */
export const avatarSx: SxProps<Theme> = {
  bgcolor: palette.primary['00'],
  color: palette.primary.main,
  fontWeight: 600,
};

/**
 * Restyles DatePickerField (44px, calendar icon at the LEFT) into the
 * reference's native-date-input look: icon on the right, field sized and
 * bordered like the inputs beside it. `&&` doubles specificity so these win
 * over the component's own inline sx.
 */
export const dateFieldSx = (
  height: number,
  borderColor?: string,
  fontSize = 14,
): SxProps<Theme> => ({
  '&& .MuiOutlinedInput-root, && .MuiPickersInputBase-root': {
    height,
    minHeight: height,
    borderRadius: height >= 40 ? '6px' : '4px',
    ...(borderColor ? { borderColor } : {}),
  },
  // The reference's calendar affordance sits at the right-hand end.
  '&& .MuiInputAdornment-positionStart': { order: 2, ml: 'auto', mr: 0 },
  '&& .MuiInputAdornment-positionStart .MuiSvgIcon-root': {
    fontSize: 18,
    color: palette.secondary['70'],
  },
  '&& .MuiInputBase-input, && .MuiPickersSectionList-root': {
    fontSize,
    padding: '0 4px 0 8px',
  },
});

/** A dialog's width: its designed size, or the screen less a margin on a phone. */
export const dialogWidth = (max: string) => `min(${max}, calc(100vw - 32px))`;

/** Quiet scrollbars for inner panes — visible only while there is overflow. */
export const thinScroll = {
  scrollbarWidth: 'none',
  scrollbarColor: `${palette.stroke['04']} transparent`,
  '&::-webkit-scrollbar': { width: '6px', height: '6px' },
  '&::-webkit-scrollbar-thumb': { backgroundColor: palette.stroke['04'], borderRadius: '3px' },
  '&::-webkit-scrollbar-track': { backgroundColor: 'transparent' },
} as const;
