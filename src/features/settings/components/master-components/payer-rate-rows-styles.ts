import { palette } from '../../../../theme/palette';

/** One payer rate: its fields in a card, the remove button beside it. */
export const payerRateRowSx = {
  display: 'flex',
  gap: 1,
  mb: 1.5,
  p: 1.5,
  border: `1px solid ${palette.stroke['02']}`,
  borderRadius: '8px',
} as const;

/** Payer Type · Payer / Provider · Allowed / Facility Allowed · From / End — two across, so the date pickers keep their width. */
export const payerRateGridSx = {
  flex: 1,
  minWidth: 0,
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
  gap: 1.5,
} as const;
