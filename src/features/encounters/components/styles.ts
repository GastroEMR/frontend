import { palette } from '../../../theme/palette';

/**
 * Shared looks of the encounter screen (design `css/screen-encounter.css`).
 *
 * Sizing rules every encounter form follows: inputs, selects and pickers at the shared components' own size
 * (40px, 16px text); labels through `CustomLabel` (or `fieldLabelSx`, its look, where a label is placed by hand);
 * help and status lines `helperSx` (12px), errors `formErrorSx` / the inputs' own 12px; badges `badgeSx` /
 * `badgeToneSx`; cards and inner panels 8px radius. Two-column grids: a dialog or drawer (full width of its own)
 * goes two across from `sm`; a card in the encounter body (between the two rails) from `md`. Primary commit
 * buttons (Save, Sign, Add) at the default size; head-row and card-title actions `size="sm"`.
 */
export const sectionCardSx = {
  p: '14px 16px', mb: 1.5, borderRadius: '8px', border: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.solid.white,
  '&:last-of-type': { mb: 0 },
} as const;

/** The green-barred section heading. */
export const sectionTitleSx = {
  display: 'flex', alignItems: 'flex-start', gap: 1, fontSize: 13, fontWeight: 600, color: palette.text.primary, lineHeight: 1.3,
  // A long unbroken title ("AAAA…") wraps inside its card instead of running past the edge (KAN-1905).
  overflowWrap: 'anywhere',
  // Pinned to the first line, so a heading that wraps keeps its bar beside its opening words.
  '&::before': { content: '""', display: 'inline-block', flexShrink: 0, mt: '1.5px', width: 3, height: 14, borderRadius: 2, backgroundColor: palette.primary.main },
} as const;

/** A label placed by hand (a widget's sub-title, the spacer that lines a checkbox up with its neighbour) — `CustomLabel`'s own look. */
export const fieldLabelSx = { display: 'block', fontSize: 13, fontWeight: 400, color: palette.text.primary, mb: 1, lineHeight: 1.33 } as const;

export const chipSx = (on: boolean, disabled = false) => ({
  px: 1.25, py: 0.5, borderRadius: '6px', fontSize: 12.5, fontWeight: 500, lineHeight: 1.2,
  border: `1px solid ${on ? palette.primary['70'] : palette.neutral['20']}`,
  backgroundColor: on ? palette.primary['70'] : palette.solid.white,
  color: on ? palette.solid.white : palette.text.primary,
  opacity: disabled ? 0.6 : 1,
});

export const badgeSx = {
  fontSize: 10.5, fontWeight: 600, px: 0.75, py: 0.25, borderRadius: '6px', border: `1px solid ${palette.neutral['10']}`,
  backgroundColor: palette.neutral['05'], color: palette.text.secondary, whiteSpace: 'nowrap',
} as const;

export const cardSx = { border: `1px solid ${palette.neutral['10']}`, borderRadius: '12px', backgroundColor: palette.solid.white } as const;

/** A label over a value on the PDFs (patient box, answers). */
export const printLabelSx = { fontSize: 10.5, color: palette.text.secondary, lineHeight: 1.3, mb: 0.25 } as const;

/** Help and status lines under a control or card title (one size across the encounter). */
export const helperSx = { fontSize: 12, color: palette.text.secondary, lineHeight: 1.4 } as const;

/** A signature's three lines: "✓ Signed electronically by …", the name in script, the caption. */
export const signedLineSx = { fontSize: 13, color: palette.positive['70'] } as const;
export const signedNameSx = { fontSize: 20, fontStyle: 'italic', color: palette.text.primary, mt: 0.5, lineHeight: 1.3 } as const;
export const captionSx = { fontSize: 11.5, color: palette.text.secondary, mt: 0.5 } as const;

/** A warning callout under a control (a reversal agent) — one look everywhere. */
export const noteSx = {
  p: 1.25, borderRadius: '8px', fontSize: 13, lineHeight: 1.45,
  backgroundColor: palette.warning['01'], color: palette.warning['70'], border: `1px solid ${palette.warning['02']}`,
} as const;
/** The same callout for a danger (the propofol egg / soy allergy). */
export const alertSx = { ...noteSx, backgroundColor: palette.negative['01'], color: palette.negative['70'], border: `1px solid ${palette.negative['30']}` } as const;
/** A form's own error line (a refused save) under its fields — the shared input error size. */
export const formErrorSx = { fontSize: 12, color: palette.negative.main } as const;

/** One column width for every checklist of options in the encounter's forms (`CheckboxGroupField minColumn`). */
export const CHECKS_COLUMN = '12rem';

/** The badge in a tone: a flagged row, a Yes / No result, the "Latest" row, a default-preview tag. */
export const badgeToneSx = (tone: 'neutral' | 'warning' | 'positive' | 'primary' | 'negative') => {
  const tones = {
    neutral: { border: palette.neutral['10'], bg: palette.neutral['05'], fg: palette.text.secondary },
    warning: { border: palette.warning['02'], bg: palette.warning['01'], fg: palette.warning['70'] },
    positive: { border: palette.positive['05'], bg: palette.positive['01'], fg: palette.positive['70'] },
    primary: { border: palette.primary['00'], bg: palette.primary['00'], fg: palette.primary.main },
    negative: { border: palette.negative['30'], bg: palette.negative['05'], fg: palette.negative['70'] },
  }[tone];
  return { ...badgeSx, border: `1px solid ${tones.border}`, backgroundColor: tones.bg, color: tones.fg } as const;
};
