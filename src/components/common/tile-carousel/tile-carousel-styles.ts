import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

export const carouselSx: SxProps<Theme> = { flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 };

export const carouselDotsSx: SxProps<Theme> = {
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  gap: 0.75,
  '@media print': { display: 'none' },
};

/** A dot; the current one stretches into a brand-green dash. */
export const carouselDotSx = (active: boolean): SxProps<Theme> => ({
  width: active ? 18 : 6,
  height: 6,
  p: 0,
  border: 0,
  borderRadius: '3px',
  cursor: 'pointer',
  backgroundColor: active ? palette.primary.main : palette.neutral['20'],
  transition: 'width 0.2s, background-color 0.2s',
});
