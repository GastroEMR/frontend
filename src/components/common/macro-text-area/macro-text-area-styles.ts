import { palette } from '../../../theme/palette';

export const paperSx = {
  mt: 0.75,
  borderRadius: '10px',
  overflow: 'hidden',
  border: `1px solid ${palette.neutral['10']}`,
  boxShadow: palette.shadow.md,
  backgroundColor: palette.solid.white,
} as const;

export const headerSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.75,
  px: 1.5,
  py: 1,
  borderBottom: `1px solid ${palette.neutral['10']}`,
  backgroundColor: palette.primary['00'],
} as const;

/** Six rows tall: enough to scan, short enough that the next page is one scroll away. */
export const listSx = {
  m: 0,
  p: 0.5,
  listStyle: 'none',
  maxHeight: 216,
  overflowY: 'auto',
} as const;

export const rowSx = (active: boolean) => ({
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  px: 1,
  py: 0.75,
  borderRadius: '6px',
  cursor: 'pointer',
  // A bar on the left marks the keyboard row, so it reads without colour alone.
  boxShadow: active ? `inset 3px 0 0 ${palette.primary.main}` : 'none',
  backgroundColor: active ? palette.primary['00'] : 'transparent',
  transition: 'background-color 120ms',
});

export const rowIconSx = (active: boolean) => ({
  color: active ? palette.primary.main : palette.text.disabled,
  flexShrink: 0,
});

export const emptySx = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 0.5,
  px: 2,
  py: 2.5,
  textAlign: 'center',
} as const;

export const footerSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.5,
  px: 1.5,
  py: 0.75,
  borderTop: `1px solid ${palette.neutral['10']}`,
  backgroundColor: palette.neutral['05'],
  fontSize: 11,
  color: palette.text.secondary,
  '& > span:not(:first-of-type)': { ml: 1 },
} as const;

export const kbdSx = {
  px: 0.5,
  py: 0.125,
  borderRadius: '4px',
  border: `1px solid ${palette.neutral['20']}`,
  backgroundColor: palette.solid.white,
  fontSize: 10.5,
  fontWeight: 600,
  color: palette.text.primary,
  lineHeight: 1.4,
} as const;
