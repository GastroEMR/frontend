import { palette } from '../../../../theme/palette';

export const statusLineSx = { display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' } as const;
export const mutedTextSx = { fontSize: 12, color: palette.text.secondary } as const;
export const errorTextSx = { fontSize: 13, color: palette.negative['70'] } as const;

/** "Policy on file — not checked with the payer": a hint, not a failure. */
export const onFileNoteSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.75,
  px: 1.25,
  py: 0.75,
  borderRadius: '6px',
  fontSize: 13,
  color: palette.informative['70'],
  backgroundColor: palette.informative['01'],
} as const;

/** Under a fact whose payer value differs from the insurance on file (KAN-2489). */
export const mismatchSx = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 0.5,
  mt: 0.5,
  fontSize: 12,
  color: palette.warning['70'],
} as const;

export const summaryGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' },
  gap: 1.5,
} as const;
export const summaryValueSx = { fontSize: 14, color: palette.text.primary, wordBreak: 'break-word' } as const;

export const tableTitleSx = { fontSize: 14, fontWeight: 600, color: palette.primary['50'], px: 2, py: 1.25 } as const;
export const filtersSx = { display: 'flex', gap: 1.5, flexWrap: 'wrap' } as const;

/* The Eligibility Report: one card per section, four facts across, the benefit tiles in a row. */
export const reportSx = { display: 'flex', flexDirection: 'column', gap: 2 } as const;
export const sectionSx = { border: `1px solid ${palette.neutral['10']}`, borderRadius: '12px', p: 2 } as const;
export const sectionTitleSx = { fontSize: 15, fontWeight: 600, color: palette.text.primary, mb: 1.5 } as const;
export const factGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
  gap: 2,
} as const;
export const tileGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
  gap: 1.5,
} as const;
export const tileSx = {
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '10px',
  p: 1.5,
  backgroundColor: palette.secondary['10'],
} as const;
export const tileTitleSx = { fontSize: 13, fontWeight: 600, color: palette.text.primary, mb: 1 } as const;
export const tileBigSx = { fontSize: 22, fontWeight: 700, color: palette.text.primary } as const;
export const tileRowSx = { display: 'flex', justifyContent: 'space-between', fontSize: 13, color: palette.text.secondary } as const;
export const headerMetaSx = { display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', minWidth: 0 } as const;
