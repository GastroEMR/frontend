import { palette } from '../../../../theme/palette';
import { sectionCardSx, sectionTitleSx } from '../styles';

/** The report's cards and headings — the encounter's section card, one per reference block. */
export const reportCardSx = sectionCardSx;
export const reportH3Sx = { ...sectionTitleSx, mb: 1.25 } as const;
/** A required field's inline message ("Impression is required."). */
export const fieldErrorSx = { mt: 0.5, fontSize: 12, color: palette.negative.main } as const;
/** A required card heading's asterisk — red, like `CustomLabel isRequired`. */
export const requiredMarkSx = { color: palette.negative.main, ml: '0.2rem' } as const;
/** A card's head row: title left, one action right (Set Defaults, Add Biopsy, Add Photos). */
export const cardHeadSx = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mb: 1.25 } as const;
/** Selects two across on desktop, stacked on a phone. */
export const twoColSx = { display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' } } as const;
export { helperSx } from '../styles';
/** "No findings recorded yet" / "No photos yet" — the reference's dashed empty box. */
export const emptyBoxSx = {
  p: 2, borderRadius: '8px', border: `1px dashed ${palette.neutral['20']}`, fontSize: 13, color: palette.text.secondary, textAlign: 'center',
} as const;

/** Fax Report's attached-file row: the generated PDF that goes out, with a View link. */
export const attachmentSx = {
  display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.75, borderRadius: '8px',
  border: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.neutral['05'],
} as const;
