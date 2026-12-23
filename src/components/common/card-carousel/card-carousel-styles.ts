import { keyframes } from '@mui/material';
import { palette } from '../../../theme/palette';

const slideIn = keyframes`from { opacity: 0; transform: translateX(var(--shift, 12px)); } to { opacity: 1; transform: none; }`;

export const frameSx = { display: 'flex', alignItems: 'center', gap: 1 } as const;

/** One page of cards: `size` equal columns, so three cards always sit in a row the same width. */
export const pageSx = (size: number, shift: number) => ({
  flex: 1,
  minWidth: 0,
  display: 'grid',
  gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
  gap: 1.5,
  alignItems: 'start',
  '--shift': `${shift}px`,
  animation: `${slideIn} 220ms ease-out`,
  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
}) as const;

export const arrowSx = {
  flex: 'none',
  display: 'grid',
  placeItems: 'center',
  width: 34,
  height: 34,
  borderRadius: '50%',
  border: `1px solid ${palette.neutral['20']}`,
  backgroundColor: palette.solid.white,
  color: palette.neutral['70'],
  cursor: 'pointer',
  '&:hover:not(:disabled)': { borderColor: palette.primary.main, color: palette.primary.main, backgroundColor: palette.primary['00'] },
  '&:focus-visible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: 2 },
  '&:disabled': { opacity: 0.4, cursor: 'default' },
} as const;

export const footerSx = { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1.5, position: 'relative', mt: 1.25 } as const;

export const dotsSx = { display: 'flex', alignItems: 'center', gap: 0.75 } as const;

export const dotSx = (active: boolean) => ({
  p: 0,
  height: 8,
  width: active ? 22 : 8,
  border: 0,
  borderRadius: '4px',
  backgroundColor: active ? palette.primary.main : palette.neutral['30'],
  cursor: 'pointer',
  transition: 'width 200ms ease, background-color 200ms ease',
  '&:hover': { backgroundColor: active ? palette.primary.main : palette.neutral['40'] },
  '&:focus-visible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: 2 },
}) as const;

/** "4–6 of 7", tucked at the right of the dots. */
export const countSx = { position: 'absolute', right: 0, fontSize: 12, color: palette.text.secondary, fontVariantNumeric: 'tabular-nums' } as const;
