import { palette } from '../../../../theme/palette';

/** #, CPT, Charge, Primary Paid, Paid Date, Adjustments, Left over — the reference COB grid. */
const COLUMNS = '32px 80px 120px 130px 170px minmax(380px, 1fr) 100px';

export const cobTableSx = {
  border: `1px solid ${palette.stroke['02']}`,
  borderRadius: '8px',
  overflowX: 'auto',
} as const;

export const cobHeadSx = {
  display: 'grid',
  gridTemplateColumns: COLUMNS,
  gap: 1.5,
  px: 1.5,
  py: 1.25,
  minWidth: 1060,
  bgcolor: palette.secondary['10'],
  fontSize: 13,
  fontWeight: 600,
  color: palette.neutral['80'],
} as const;

export const cobRowSx = {
  display: 'grid',
  gridTemplateColumns: COLUMNS,
  gap: 1.5,
  alignItems: 'start',
  px: 1.5,
  py: 1.5,
  minWidth: 1060,
  borderTop: `1px solid ${palette.stroke['02']}`,
  fontSize: 14,
} as const;

/** Group · reason · amount · delete, one adjustment per row. */
export const adjustmentRowSx = {
  display: 'grid',
  gridTemplateColumns: '96px minmax(80px, 1fr) 120px 32px',
  gap: 1,
  alignItems: 'start',
  mb: 1,
} as const;

export const cellTextSx = { pt: 1, fontVariantNumeric: 'tabular-nums' } as const;

export const leftOverSx = (balanced: boolean) => ({
  ...cellTextSx,
  textAlign: 'right',
  fontWeight: 600,
  color: balanced ? palette.neutral['80'] : palette.negative.main,
}) as const;

export const notSentSx = { fontSize: 12, color: palette.text.secondary, mt: 0.5 } as const;
