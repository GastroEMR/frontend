import { palette } from '../../../../theme/palette';

/** The chevron that folds an invoice's payments out. */
export const toggleSx = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 28,
  height: 28,
  p: 0,
  border: 0,
  borderRadius: '6px',
  background: 'none',
  color: palette.neutral['70'],
  cursor: 'pointer',
  '&:hover': { backgroundColor: palette.stroke['02'] },
  '&:focus-visible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: 1 },
} as const;

/** The fold-out's surface, under an invoice or under a patient's row. */
export const foldCellSx = { backgroundColor: palette.secondary['10'], py: 1.5 } as const;

export const paymentTableSx = {
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '8px',
  backgroundColor: palette.solid.white,
  overflow: 'hidden',
  maxWidth: 760,
} as const;

export const paymentRowSx = {
  display: 'grid',
  gridTemplateColumns: '110px 130px minmax(0, 1fr) minmax(0, 1fr) 110px',
  gap: 1.5,
  px: 1.5,
  py: 1,
  fontSize: 13,
  alignItems: 'center',
  '& + &': { borderTop: `1px solid ${palette.neutral['10']}` },
} as const;

export const paymentHeadSx = { ...paymentRowSx, fontWeight: 600, color: palette.neutral['70'], backgroundColor: palette.stroke['02'] } as const;
