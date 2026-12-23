import type { SxProps, Theme } from '@mui/material';
import { printTableSx } from '../../../../../components/common';
import { palette } from '../../../../../theme/palette';

/**
 * One printed page at letter size (8.5 × 11 in at CSS inches). `pagesToPdf`
 * captures each page whole, so the box is the paper — nothing slices it.
 */
export const paperPageSx = {
  width: '8.5in',
  height: '11in',
  boxSizing: 'border-box',
  p: '0.35in',
  overflow: 'hidden',
  backgroundColor: palette.solid.white,
  color: palette.neutral['80'],
  fontSize: 9,
  lineHeight: 1.3,
  border: `1px solid ${palette.neutral['10']}`,
  mx: 'auto',
  mb: 2,
  '&:last-of-type': { mb: 0 },
} as const;

export const paperHeaderSx = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  gap: 2,
  pb: 0.75,
  mb: 0.75,
  borderBottom: `2px solid ${palette.neutral['80']}`,
} as const;

export const paperTitleSx = { fontSize: 13, fontWeight: 700, letterSpacing: '0.02em' } as const;

/** Twelve columns; each box spans as many as the printed form gives it. */
export const paperGridSx = {
  display: 'grid',
  gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
  borderTop: `1px solid ${palette.neutral['60']}`,
  borderLeft: `1px solid ${palette.neutral['60']}`,
  mb: 0.75,
} as const;

export const paperBoxSx = {
  minHeight: 30,
  px: 0.5,
  py: 0.25,
  borderRight: `1px solid ${palette.neutral['60']}`,
  borderBottom: `1px solid ${palette.neutral['60']}`,
  overflow: 'hidden',
} as const;

export const paperLabelSx = { fontSize: 7, fontWeight: 600, textTransform: 'uppercase', color: palette.neutral['60'] } as const;

export const paperValueSx = { fontSize: 10, fontWeight: 500, whiteSpace: 'pre-line', wordBreak: 'break-word' } as const;

/** The service-line table: the form's numbered rows, blank rows still drawn. */
export const paperLinesSx: SxProps<Theme> = {
  ...(printTableSx as object),
  fontSize: 9,
  mb: 0.75,
  '& th, & td': { border: `1px solid ${palette.neutral['60']}`, padding: '2px 4px', height: 16, verticalAlign: 'middle' },
  '& th': { fontWeight: 600, fontSize: 7, textTransform: 'uppercase', backgroundColor: palette.neutral['05'] },
  '& td.num': { textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' },
  '& tr.ndc td': { fontSize: 8, color: palette.neutral['60'], backgroundColor: palette.neutral['05'] },
};

/** The dialog's preview: the sheets on a grey desk, scrolling inside the dialog. */
export const paperScrollSx = {
  maxHeight: '70vh',
  overflow: 'auto',
  p: 2,
  backgroundColor: palette.neutral['05'],
  borderRadius: '6px',
} as const;

/** One CMS-1500 sheet: the official form image at letter size, values laid over it. */
export const cms1500PageSx = {
  position: 'relative',
  width: '8.5in',
  height: '11in',
  backgroundColor: palette.solid.white,
  border: `1px solid ${palette.neutral['10']}`,
  overflow: 'hidden',
  mx: 'auto',
  mb: 2,
  '&:last-of-type': { mb: 0 },
} as const;

/** A value on the form: typed in a monospaced face, one line, clipped to its field (as the PDF's own fields do). */
export const cms1500ValueSx = {
  position: 'absolute',
  display: 'flex',
  alignItems: 'center',
  px: '1px',
  boxSizing: 'border-box',
  fontFamily: '"Courier New", Courier, monospace',
  lineHeight: 1,
  color: palette.neutral['80'],
  whiteSpace: 'nowrap',
  overflow: 'hidden',
} as const;
