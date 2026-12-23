import { palette } from '../../../../theme/palette';

export const sectionSx = {
  border: `1px solid ${palette.stroke['02']}`,
  borderRadius: '8px',
  p: 2,
  display: 'flex',
  flexDirection: 'column',
  gap: 1.5,
  // A grid cell will not shrink below its widest content by default, so one
  // long payer name would stretch the box off the dialog.
  minWidth: 0,
  overflow: 'hidden',
} as const;

export const sectionTitleSx = { fontSize: 14, fontWeight: 600, color: palette.primary['50'] } as const;

export const infoLabelSx = { fontSize: 12, color: palette.text.secondary } as const;
export const infoValueSx = { fontSize: 13, color: palette.text.primary } as const;

export const fieldGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' },
  gap: 1.5,
} as const;

export const procedureRowSx = {
  display: 'grid',
  // The modifier column fits four boxes that each show a full two-character value; the last one is the 40px remove button.
  gridTemplateColumns: { xs: '1fr', md: '128px 84px minmax(200px, 1fr) 292px 40px' },
  gap: 1,
  alignItems: 'start',
} as const;

/** Remove-procedure button: the same 40px as the fields beside it, so it sits level with them. */
export const removeLineSx = {
  width: 40,
  height: 40,
  borderRadius: '8px',
  border: `1px solid ${palette.stroke['03']}`,
  color: palette.text.secondary,
  '&:hover': { color: palette.negative.main, borderColor: palette.negative.main, backgroundColor: palette.negative['01'] },
  '&.Mui-disabled': { opacity: 0.45 },
} as const;

export const modifierBoxesSx = {
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  gap: 0.75,
  // The field's own 12px side padding leaves too little room in a narrow box for "OM": trim it here only.
  '& .MuiInputBase-root': { px: 0.5 },
  '& input': { textAlign: 'center', textTransform: 'uppercase', px: 0, fontWeight: 600, letterSpacing: 0.5 },
} as const;

/** Step 2's Code / Modifier cells: never wrap or cut off, the table scrolls sideways instead. */
export const codeCellSx = { whiteSpace: 'nowrap', minWidth: 84, fontVariantNumeric: 'tabular-nums' } as const;
export const modifierCellSx = { whiteSpace: 'nowrap', minWidth: 150 } as const;
export const modifierPillsSx = { display: 'inline-flex', flexWrap: 'nowrap', gap: 0.5, alignItems: 'center' } as const;
export const modifierPillSx = {
  px: 0.75, py: 0.125, borderRadius: '6px', fontSize: 12, fontWeight: 600, lineHeight: 1.5,
  color: palette.informative['70'], backgroundColor: palette.informative['01'], border: `1px solid ${palette.informative['30']}`,
} as const;

export const linkButtonSx = {
  fontSize: 13,
  color: palette.primary['50'],
  cursor: 'pointer',
  background: 'none',
  border: 'none',
  p: 0,
} as const;

export const ratesTableSx = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: 13,
  '& th': {
    backgroundColor: palette.secondary['10'],
    color: palette.text.primary,
    fontWeight: 600,
    fontSize: 12,
    textAlign: 'left',
    p: 1,
    borderBottom: `1px solid ${palette.stroke['03']}`,
    whiteSpace: 'nowrap',
  },
  '& td': { p: 1, borderBottom: `1px solid ${palette.stroke['02']}`, verticalAlign: 'middle' },
} as const;

export const dueSx = { fontSize: 15, fontWeight: 700, color: palette.primary['50'] } as const;

/** Step 2's PATIENT / ENCOUNTER / INSURANCE strip. */
export const summaryGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' },
  gap: 2,
} as const;

/** The "Current Estimate Due" banner and its figures. */
export const dueBannerSx = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  flexWrap: 'wrap',
  gap: 2,
  px: 2,
  py: 1.5,
  borderRadius: '8px',
  border: `1px solid ${palette.primary['20']}`,
  backgroundColor: palette.secondary['10'],
} as const;

export const dueFigureSx = { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0.25 } as const;

/** A rates row for the place not picked reads quieter than the picked one. */
export const unpickedRowSx = { color: palette.text.secondary } as const;

/** Billed / Allowed per unit: one width, top-aligned so the boxes line up despite Billed's fee line underneath. */
export const rateInputCellSx = { width: 140, minWidth: 140, verticalAlign: 'top !important' } as const;

export const matchSx = (found: boolean) => ({
  fontSize: 12,
  color: found ? palette.positive['70'] : palette.warning['70'],
}) as const;

/** The four figures the estimate is worked out from, side by side. */
export const shareGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, minmax(0, 1fr))' },
  gap: 1.5,
} as const;


/** "Estimate — not a claim adjudication", amber while something the estimate needs is missing. */
export const estimateNoticeSx = (incomplete: boolean) => ({
  display: 'flex',
  flexDirection: 'column',
  gap: 0.5,
  px: 2,
  py: 1.25,
  borderRadius: '8px',
  border: `1px solid ${incomplete ? palette.warning['02'] : palette.stroke['02']}`,
  backgroundColor: incomplete ? palette.warning['01'] : palette.secondary['10'],
  color: incomplete ? palette.warning['70'] : palette.text.primary,
}) as const;
