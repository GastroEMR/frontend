import type { ScrubProblemSeverityEnum } from '../../../../sdk/schemas';
import { palette } from '../../../../theme/palette';

/** Scrub problem colours: an error blocks submit (critical), a warning does not (caution) — the chip tones of the same names. */
export const SCRUB_TONE: Record<ScrubProblemSeverityEnum, { text: string; fill: string; border: string }> = {
  error: { text: palette.negative['70'], fill: palette.negative['01'], border: palette.negative['30'] },
  warning: { text: palette.warning['70'], fill: palette.warning['01'], border: palette.warning['70'] },
};

export const sectionSx = { mb: 3 } as const;

export const sectionTitleSx = { fontSize: 15, fontWeight: 600, color: palette.text.primary, mb: 1.5 } as const;

/** One field per row on a phone, two on a tablet, all of them from `md` up. */
export const fieldGridSx = (columns: number) => ({
  display: 'grid',
  gridTemplateColumns: {
    xs: 'minmax(0, 1fr)',
    sm: `repeat(${Math.min(columns, 2)}, minmax(0, 1fr))`,
    md: `repeat(${columns}, minmax(0, 1fr))`,
  },
  gap: 2,
  mb: 2,
});

/** One diagnosis / one line: a bordered row on the drawer's surface. */
export const itemCardSx = {
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '8px',
  p: 1.5,
  mb: 1.5,
  backgroundColor: palette.solid.white,
} as const;

/** The pointer letter / line number badge. */
export const badgeSx = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: 24,
  height: 24,
  px: 0.5,
  borderRadius: '6px',
  fontSize: 12,
  fontWeight: 600,
  color: palette.primary['80'],
  backgroundColor: palette.primary['00'],
  flexShrink: 0,
} as const;

export const mutedTextSx = { fontSize: 13, color: palette.text.secondary } as const;

/** The Collected strip under the claim summary: one quiet row of what the desk took. */
export const collectedStripSx = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 2,
  mb: 2,
  px: 1.5,
  py: 1,
  borderRadius: '8px',
  border: `1px solid ${palette.neutral['10']}`,
} as const;

/** A read-only money table drawn as a grid, one row per claim line. */
export const moneyGridSx = (columns: string) => ({
  display: 'grid',
  gridTemplateColumns: columns,
  gap: 1,
  alignItems: 'center',
  py: 0.75,
  borderBottom: `1px solid ${palette.neutral['10']}`,
});

export const moneyHeadSx = { fontSize: 12, fontWeight: 600, color: palette.text.secondary } as const;

export const moneyCellSx = { fontSize: 13, textAlign: 'right', fontVariantNumeric: 'tabular-nums' } as const;

/** A field-array / form-level message under its group, in the inputs' error colour. */
export const errorTextSx = { fontSize: 12, color: palette.negative.main, mt: 0.5 } as const;

/** The claim page: the form, and the patient / policy / visit column beside it from `lg` up. */
export const pageGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 340px' },
  gap: 2,
  alignItems: 'start',
} as const;

/** The context column: above the form on a narrow screen (who and what first), beside it and pinned on a wide one. */
export const asideSx = {
  display: 'grid',
  gap: 2,
  order: { xs: -1, lg: 0 },
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'minmax(0, 1fr)' },
  position: { lg: 'sticky' },
  top: { lg: 16 },
} as const;

/** One section of the claim page; the section inside drops its trailing gap. */
export const cardSx = {
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '12px',
  p: { xs: 1.5, sm: 2 },
  mb: 2,
  backgroundColor: palette.solid.white,
  minWidth: 0,
  '& > :last-child': { mb: 0 },
} as const;

/** A sidebar row: label left, value right. */
export const factRowSx = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'baseline',
  gap: 2,
  py: 0.5,
} as const;

/** A card's title row: the title left, its search (or toggle) right; wraps on a phone. */
export const cardHeadSx = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  flexWrap: 'wrap',
  gap: 1.5,
  mb: 1.5,
} as const;

/** The ICD / CPT search in a card's title row: full width on a phone, fixed beside the title on wider screens. */
export const searchBoxSx = { width: { xs: '100%', sm: 300 } } as const;

/** A sub-section inside Billing Details (Service / Provider / Payment): bordered, its title on a tinted bar. */
export const subSectionSx = {
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '8px',
  overflow: 'hidden',
  backgroundColor: palette.solid.white,
  '& + &': { mt: 1.5 },
} as const;

export const subSectionTitleSx = {
  fontSize: 14,
  fontWeight: 600,
  color: palette.text.primary,
  px: { xs: 1.5, sm: 2 },
  py: 1,
  backgroundColor: palette.secondary['10'],
  borderBottom: `1px solid ${palette.neutral['10']}`,
} as const;

/** One diagnosis pointer on a line: a numbered toggle, filled when the line points at it. */
export const pointerChipSx = (on: boolean) => ({
  minWidth: 28,
  height: 28,
  px: 0.75,
  borderRadius: '6px',
  border: `1px solid ${on ? palette.primary.main : palette.neutral['20']}`,
  backgroundColor: on ? palette.primary['00'] : palette.solid.white,
  color: on ? palette.primary['80'] : palette.text.secondary,
  fontSize: 13,
  fontWeight: on ? 600 : 400,
  cursor: 'pointer',
  '&:disabled': { cursor: 'not-allowed', opacity: 0.5 },
});

/** What the desk collected at the visit: a tinted strip of three amounts. */
export const collectedCardSx = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' },
  gap: 2,
  p: { xs: 1.5, sm: 2 },
  mb: 2,
  borderRadius: '12px',
  border: `1px solid ${palette.neutral['10']}`,
  backgroundColor: palette.secondary['10'],
} as const;

/** A line's four modifier boxes: 68px, so two characters and the placeholder fit inside the input's own padding, centred and upper-cased. */
export const modifierGridSx = {
  display: 'grid',
  gridTemplateColumns: 'repeat(4, 68px)',
  gap: 0.75,
  '& input': {
    textAlign: 'center',
    textTransform: 'uppercase',
    fontWeight: 600,
    fontSize: 14,
    letterSpacing: '0.04em',
    px: '4px !important',
  },
  '& input::placeholder': { fontWeight: 400, letterSpacing: 0 },
} as const;
