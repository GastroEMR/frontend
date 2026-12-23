import { alpha, type SxProps, type Theme } from '@mui/material';
import { palette } from '../../../../theme/palette';
import { hiddenScrollbarSx } from '../../../../theme/scrollbar';

export const upcomingCardSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 0.75,
  px: 2.5,
  py: 1.5,
  borderRadius: '10px',
  border: `1px solid ${palette.neutral['10']}`,
  backgroundColor: palette.solid.white,
  minWidth: 0,
};

export const factSx: SxProps<Theme> = { display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 };

export const sectionTitleSx: SxProps<Theme> = {
  fontSize: { xs: 18, md: 20 },
  fontWeight: 700,
  letterSpacing: '-0.015em',
  color: palette.text.primary,
};

export const factRowSx: SxProps<Theme> = { display: 'flex', flexWrap: 'wrap', columnGap: 3.5, rowGap: 0.75, minWidth: 0 };

export const cardFooterSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 1.5,
  // Pinned to the bottom: cards in a row stretch to one height, so the buttons line up too.
  mt: 'auto',
  pt: 1,
  borderTop: `1px solid ${palette.neutral['10']}`,
};

/** The ⓘ, the video icon and the buttons move as one block on a single line: when the card is too
 *  narrow the block drops below the intake link, right-aligned. Only a phone lets it wrap. */
export const footerActionsSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: { xs: 'wrap', sm: 'nowrap' },
  justifyContent: 'flex-end',
  gap: 1,
  ml: 'auto',
  '& .MuiButton-root': { whiteSpace: 'nowrap' },
};

/** "Join Video Visit" as a filled icon, the size of the small buttons beside it. */
export const joinIconSx: SxProps<Theme> = {
  width: 32,
  height: 32,
  borderRadius: '8px',
  backgroundColor: palette.primary.main,
  color: palette.solid.white,
  '&:hover': { backgroundColor: palette.primary.dark },
};

export const intakeLinkSx: SxProps<Theme> = {
  mr: 'auto',
  fontSize: 14,
  fontWeight: 600,
  color: palette.primary.main,
  textDecoration: 'underline',
  textUnderlineOffset: '3px',
};

/** Upcoming visits sit in one row, two in view at a time (one on a phone), and
 *  scroll sideways a pair at a time — only every other card is a snap point. */
export const upcomingRowSx: SxProps<Theme> = {
  display: 'flex',
  gap: 2,
  overflowX: 'auto',
  scrollSnapType: 'x mandatory',
  '& > *': { flex: { xs: '0 0 100%', md: '0 0 calc(50% - 8px)' }, scrollSnapAlign: { xs: 'start', md: 'none' } },
  '& > :nth-of-type(odd)': { scrollSnapAlign: { md: 'start' } },
  // No bar: the ‹ › beside the heading (and swipe / trackpad) move the row.
  ...hiddenScrollbarSx,
};

export const rowArrowSx: SxProps<Theme> = {
  width: 32,
  height: 32,
  border: `1px solid ${palette.neutral['10']}`,
  backgroundColor: palette.solid.white,
  color: palette.text.secondary,
};

export const feeNoticeSx: SxProps<Theme> = {
  display: 'flex',
  gap: 1.25,
  p: 2,
  borderRadius: '8px',
  border: `1px solid ${palette.warning['02']}`,
  backgroundColor: palette.warning['01'],
  color: palette.warning['70'],
};

export const detailsBoxSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: 'max-content minmax(0, 1fr)',
  columnGap: 2.5,
  rowGap: 1,
  p: 2,
  borderRadius: '8px',
  backgroundColor: palette.neutral['05'],
  fontSize: 14,
};

export const policyNoteSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 1.5,
  maxWidth: 384,
  px: 2,
  py: 1.75,
  borderRadius: '8px',
  backgroundColor: palette.solid.white,
  color: palette.text.primary,
  border: `1px solid ${palette.neutral['10']}`,
  boxShadow: `0 8px 24px ${alpha(palette.neutral['80'], 0.18)}`,
};

export const policyNoteTextSx: SxProps<Theme> = { flex: 1, fontSize: 14, lineHeight: 1.5, color: 'inherit' };

/* ---- Visit Summary (design: patient/visit-summary) ---- */

/** One section of the summary: a card, its heading beside a brand rule. */
export const visitSectionSx: SxProps<Theme> = {
  display: 'grid',
  gap: 2,
  px: { xs: 2, md: 2.5 },
  py: 2.5,
  borderRadius: '10px',
  border: `1px solid ${palette.neutral['10']}`,
  backgroundColor: palette.solid.white,
  minWidth: 0,
};

export const visitSectionTitleSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 1.5,
  fontSize: 17,
  fontWeight: 600,
  color: palette.text.primary,
  '&::before': { content: '""', width: 3, height: 20, borderRadius: 4, backgroundColor: palette.primary.main, flexShrink: 0 },
};

/**
 * The band: labelled cells across the card, thin rules BETWEEN the columns. The wrapper clips the
 * leftmost cell's own rule (the grid is pulled left under it), on the first row and every row it wraps to.
 * Short facts pack at 11rem; a band holding a sentence gives every cell 22rem.
 */
export const bandWrapSx: SxProps<Theme> = { overflow: 'hidden' };
export const bandSx = (wide: boolean, print = false): SxProps<Theme> => ({
  display: 'grid',
  // Paper is 7.5in of text: the screen's tracks would leave one fact per row there, and narrower ones wrapped a
  // date or an address over 3–4 lines (KAN-2060) — two columns for long values, three for short ones.
  gridTemplateColumns: print
    ? `repeat(auto-fit, minmax(${wide ? '20rem' : '13rem'}, 1fr))`
    : { xs: 'minmax(0, 1fr)', sm: `repeat(auto-fit, minmax(${wide ? '22rem' : '11rem'}, 1fr))` },
  rowGap: 2.5,
  my: 0,
  mr: 0,
  ml: { xs: 0, sm: -2.5 },
});
export const bandCellSx = (full: boolean): SxProps<Theme> => ({
  minWidth: 0,
  px: { xs: 0, sm: 2.5 },
  borderLeft: { xs: 'none', sm: `1px solid ${palette.neutral['10']}` },
  ...(full && { gridColumn: '1 / -1' }),
});
export const bandLabelSx: SxProps<Theme> = { fontSize: 14, color: palette.text.secondary };
export const bandValueSx: SxProps<Theme> = { mt: 0.75, fontSize: 15, color: palette.text.primary, whiteSpace: 'pre-line', overflowWrap: 'anywhere' };
export const bandNoteSx: SxProps<Theme> = { mt: 1, fontSize: 14, color: palette.text.secondary, whiteSpace: 'pre-line' };

// Report photos two to a row, each whole (`contain`, never cropped) — as the provider's printed report shows them.
export const photoGridSx: SxProps<Theme> = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 };
export const photoFrameSx: SxProps<Theme> = { m: 0, border: `1px solid ${palette.neutral['10']}`, borderRadius: '8px', overflow: 'hidden', breakInside: 'avoid' };
export const photoImgSx: SxProps<Theme> = { display: 'block', width: '100%', height: 220, objectFit: 'contain', backgroundColor: palette.neutral['05'] };
export const photoCaptionSx: SxProps<Theme> = { px: 1.25, py: 0.75, fontSize: 14, color: palette.text.secondary, borderTop: `1px solid ${palette.neutral['10']}`, overflowWrap: 'anywhere' };

export const visitParaSx: SxProps<Theme> = { fontSize: 15, lineHeight: 1.6, color: palette.text.primary, whiteSpace: 'pre-line', overflowWrap: 'anywhere' };
export const visitListSx: SxProps<Theme> = {
  m: 0, pl: 2.5, display: 'grid', gap: 1.25,
  '& li': { fontSize: 15, lineHeight: 1.6, color: palette.text.primary, overflowWrap: 'anywhere' },
  '& li::marker': { color: palette.text.disabled },
};

export const visitFootSx: SxProps<Theme> = {
  display: 'flex',
  gap: 1.5,
  p: 2,
  borderRadius: '10px',
  border: `1px solid ${palette.informative['30']}`,
  backgroundColor: palette.informative['05'],
  color: palette.text.primary,
};
