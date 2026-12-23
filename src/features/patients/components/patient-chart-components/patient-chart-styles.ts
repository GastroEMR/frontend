import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../../theme/palette';
import type { SxObject } from '../../../../theme/sx';

const ellipsisSx = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const;

const card: SxProps<Theme> = {
  borderRadius: '10px',
  border: `1px solid ${palette.divider}`,
  backgroundColor: palette.background.default,
};

/* --- banner --------------------------------------------------------------- */

export const bannerSx: SxProps<Theme> = {
  ...(card as object),
  '@media print': { border: 'none', px: 0, breakInside: 'avoid' },
  borderRadius: '8px',
  // Two equal halves: identity left, read-outs and rail right. Equal so
  // neither side balloons on a wide screen; stacked below md.
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1fr)' },
  columnGap: 2,
  rowGap: 1.5,
  alignItems: 'start',
  px: 2,
  py: 1.5,
  flexShrink: 0,
};

export const bannerIdentitySx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 1.5,
  minWidth: 0,
};

/** Name row + facts, beside the avatar. */
export const bannerBodySx: SxProps<Theme> = { minWidth: 0, flex: 1 };

/** The right half: the two boxes, then the action rail. Below md the rail
 * sits above the boxes as a row, so the boxes keep the full width. */
export const bannerRightSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: { xs: 'column-reverse', md: 'row' },
  gap: 1.5,
  alignItems: { xs: 'stretch', md: 'start' },
  minWidth: 0,
};

export const bannerNameRowSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  // One line from sm up: the flag strip shrinks and scrolls in place rather
  // than dropping under the name. A phone has no room to hold that.
  flexWrap: { xs: 'wrap', sm: 'nowrap' },
  gap: 0.75,
  mb: 0.5,
  minWidth: 0,
};

export const bannerNameSx: SxProps<Theme> = {
  m: 0,
  // A phone wraps a long name (the MRN drops under it) instead of running past the card.
  flexShrink: { xs: 1, sm: 0 },
  minWidth: 0,
  fontSize: 20,
  fontWeight: 600,
  lineHeight: 1.2,
  color: palette.text.primary,
};

export const bannerMrnSx: SxProps<Theme> = {
  fontSize: 20,
  fontWeight: 400,
  fontVariantNumeric: 'tabular-nums',
  whiteSpace: 'nowrap',
  color: palette.neutral['50'],
};

/** A flag pill with its own remove — the one chip in the product that edits a record. */
export const flagChipSx: SxProps<Theme> = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 0.25,
  pl: 1,
  pr: 0.5,
  height: 20,
  borderRadius: '999px',
  fontSize: 11,
  fontWeight: 500,
  lineHeight: 1,
  whiteSpace: 'nowrap',
  color: palette.neutral['70'],
  backgroundColor: palette.neutral['05'],
  border: `1px solid ${palette.neutral['20']}`,
  '& .MuiIconButton-root': { p: 0, color: palette.neutral['50'] },
  '& .MuiSvgIcon-root': { fontSize: 12 },
};

/** The "i" after Debit / Credit in the banner's Patient Balance. */
export const balanceInfoSx: SxProps<Theme> = {
  p: 0,
  ml: 0.25,
  verticalAlign: 'text-bottom',
  color: palette.primary['50'],
  '& .MuiSvgIcon-root': { fontSize: 15 },
};

/** Under the Credit Entries table: the Refund (button or form) on the left, the credit left on the right. */
export const creditFooterSx: SxProps<Theme> = {
  mt: 1.5,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 2,
};

export const creditTotalsSx: SxProps<Theme> = {
  ml: 'auto',
  fontWeight: 600,
  color: palette.neutral['80'],
};

/** Refund Amount label, its field and the Refund button on one line. */
export const refundFormSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 1.5,
};

export const refundInputSx: SxProps<Theme> = { width: 180 };

export const flagAddSx: SxProps<Theme> = {
  width: 20,
  height: 20,
  p: 0,
  flexShrink: 0,
  color: palette.text.secondary,
  '& .MuiSvgIcon-root': { fontSize: 14 },
};

export const factsGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
  columnGap: 1.5,
  rowGap: 0.5,
};

export const factSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.5,
  minWidth: 0,
  fontSize: 13,
  color: palette.text.secondary,
  '& .MuiSvgIcon-root': { fontSize: 16, color: palette.neutral['40'], flexShrink: 0 },
  '& span': ellipsisSx,
  // Paper has no hover title: the whole value prints, wrapped.
  '@media print': { '& span': { whiteSpace: 'normal', overflow: 'visible', textOverflow: 'clip' } },
};

/** Two boxes, same width, same height. */
export const boxesSx: SxProps<Theme> = {
  flex: 1,
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
  gap: 1,
  alignItems: 'stretch',
  minWidth: 0,
};

/** White with a hairline: a tinted box inside a white card reads as a hole in it. */
export const infoBoxSx: SxProps<Theme> = {
  borderRadius: '8px',
  border: `1px solid ${palette.divider}`,
  backgroundColor: palette.background.default,
  p: 1.25,
  display: 'flex',
  flexDirection: 'column',
  gap: 0.75,
  minWidth: 0,
};

/** Label/value pairs two across inside the Details box. */
export const detailsGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: 0.75,
};

export const warnBoxSx: SxProps<Theme> = {
  ...(infoBoxSx as object),
  backgroundColor: palette.warning['01'],
  borderColor: palette.warning['50'],
  gap: '0.25rem',
};

export const boxLabelSx: SxProps<Theme> = {
  fontSize: 12,
  color: palette.text.secondary,
  lineHeight: 1.3,
};

export const boxValueSx: SxProps<Theme> = {
  fontSize: 13,
  fontWeight: 500,
  fontVariantNumeric: 'tabular-nums',
  color: palette.text.primary,
  lineHeight: 1.3,
};

export const boxInlineSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 0.75,
};

export const warnHeadSx: SxProps<Theme> = {
  minHeight: 20,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1,
  '& .MuiIconButton-root': { width: 20, height: 20, p: 0, color: palette.warning['70'] },
  '& .MuiSvgIcon-root': { fontSize: 14 },
};

export const warnHeadButtonsSx: SxProps<Theme> = { display: 'flex', gap: 0.25 };

export const warnEmptySx: SxProps<Theme> = { fontSize: 13, color: palette.text.secondary };

export const warnLabelSx: SxProps<Theme> = {
  fontSize: 12,
  color: palette.text.secondary,
  '& b': { fontWeight: 600, color: palette.warning['70'] },
};

/** The top alert: a button drawn as text, in the box's own colour, one line with its chip. */
export const warnAlertSx: SxProps<Theme> = {
  p: 0,
  minWidth: 0,
  maxWidth: '100%',
  gap: 0.75,
  justifyContent: 'flex-start',
  textAlign: 'left',
  textTransform: 'none',
  fontSize: 13,
  fontWeight: 500,
  lineHeight: 1.3,
  color: palette.warning['70'],
  '& > span': ellipsisSx,
  '&:hover': { backgroundColor: 'transparent', textDecoration: 'underline' },
};

/** Two lines, then an ellipsis. */
const clampTwo = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' };

/** The newest patient note, read in place on the box's own tint. */
export const warnNoteSx: SxProps<Theme> = {
  m: 0,
  fontSize: 13,
  lineHeight: 1.35,
  color: palette.text.primary,
  ...clampTwo,
};

export const railSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: { xs: 'row', md: 'column' },
  gap: 1,
  pl: { md: 1.5 },
  borderLeft: { xs: 'none', md: `1px solid ${palette.divider}` },
  alignItems: 'center',
  justifyContent: { xs: 'flex-end', md: 'flex-start' },
};

export const railButtonSx: SxProps<Theme> = {
  width: 32,
  height: 32,
  borderRadius: '6px',
  border: `1px solid ${palette.primary['50']}`,
  color: palette.primary['50'],
  '& .MuiSvgIcon-root': { fontSize: 16 },
  '&:hover': { backgroundColor: palette.primary['00'] },
  '&.Mui-disabled': { borderColor: palette.neutral['20'], color: palette.neutral['40'] },
};

/* --- body: sidebar + workspace ------------------------------------------- */

export const bodySx: SxProps<Theme> = {
  ...(card as object),
  flex: { xs: '0 0 auto', md: 1 },
  minHeight: 0,
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '13rem minmax(0, 1fr)' },
  overflow: { xs: 'visible', md: 'hidden' },
  // Paper has no scrollport: the frame unwinds to plain blocks so the whole
  // section prints, not one screenful of it.
  '@media print': { display: 'block', overflow: 'visible', border: 'none' },
};

export const sidebarSx: SxProps<Theme> = {
  borderRight: { md: `1px solid ${palette.divider}` },
  borderBottom: { xs: `1px solid ${palette.divider}`, md: 'none' },
  // Below md: one swipeable strip of tabs instead of a ragged wrapped block.
  overflowX: { xs: 'auto', md: 'hidden' },
  overflowY: { xs: 'hidden', md: 'auto' },
  scrollbarWidth: { xs: 'none', md: 'auto' },
  '&::-webkit-scrollbar': { display: { xs: 'none', md: 'block' } },
  py: { xs: 0, md: 1 },
  display: 'flex',
  flexDirection: { xs: 'row', md: 'column' },
  flexWrap: 'nowrap',
};

export const sidebarRowSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  px: 1.5,
  py: { xs: 1.25, md: 0.875 },
  flexShrink: 0,
  whiteSpace: 'nowrap',
  fontSize: 13,
  fontWeight: 500,
  color: palette.text.primary,
  textDecoration: 'none',
  // Left bar on the desktop rail, underline on the phone strip.
  borderLeft: { xs: 'none', md: '3px solid transparent' },
  borderBottom: { xs: '3px solid transparent', md: 'none' },
  '& .MuiSvgIcon-root': { fontSize: 18, color: palette.text.secondary },
  '&:hover': { backgroundColor: palette.secondary['10'] },
  '&[aria-current="page"]': {
    borderLeftColor: palette.primary.main,
    borderBottomColor: palette.primary.main,
    backgroundColor: palette.primary['00'],
    color: palette.primary['80'],
    '& .MuiSvgIcon-root': { color: palette.primary['80'] },
  },
};

export const workspaceSx: SxProps<Theme> = {
  minWidth: 0,
  overflowY: { xs: 'visible', md: 'auto' },
  p: 2,
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  '@media print': { overflow: 'visible', p: 0 },
};

/**
 * Pinned to the top of the scrolling workspace (as the prototype's
 * `.ch__module-head`). `top` is minus the workspace padding because a sticky
 * offset resolves against the scroll container's content edge; the negative
 * margins bleed the white band to both gutters so rows vanish behind it, and
 * the padding gives the inset back on the head's own box.
 */
export const moduleHeadSx: SxProps<Theme> = {
  position: 'sticky',
  top: -16,
  zIndex: 3,
  // A sticky band would print once at the top of the first sheet.
  '@media print': { position: 'static', boxShadow: 'none', m: 0, p: 0, pb: 1 },
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 1.5,
  mx: -2,
  mt: -2,
  px: 2,
  pt: 2,
  pb: 1.5,
  backgroundColor: palette.background.default,
  borderBottom: `1px solid ${palette.divider}`,
  boxShadow: palette.shadow.sm,
};

export const moduleTitleSx: SxProps<Theme> = {
  m: 0,
  fontSize: 16,
  fontWeight: 600,
  color: palette.text.primary,
};

/** Phones, inside a `fillRow` actions bar: this item takes a whole row (doubled class beats the bar's `> div` rule). */
export const wholeRowSx: SxObject = { '&&': { flex: { xs: '1 0 100%', sm: 'none' } } };

export const moduleActionsSx: SxObject = {
  marginLeft: 'auto',
  display: 'flex',
  alignItems: 'center',
  // Wraps, so a toolbar wider than the screen drops a row instead of pushing the whole page sideways.
  flexWrap: 'wrap',
  justifyContent: 'flex-end',
  minWidth: 0,
  maxWidth: '100%',
  gap: 1,
};

/* --- profile sections ----------------------------------------------------- */

/** A section is a white card: bordered, rounded, its head a 38px row.
 * `flexShrink: 0` — inside the scrolling flex column, `overflow: hidden`
 * would otherwise let the card shrink to its head. */
export const sectionSx: SxProps<Theme> = {
  borderRadius: '8px',
  border: `1px solid ${palette.divider}`,
  backgroundColor: palette.background.default,
  overflow: 'hidden',
  flexShrink: 0,
};

export const sectionHeadSx: SxProps<Theme> = {
  minHeight: 38,
  display: 'flex',
  // Phones: the actions drop under the title instead of running off the card's edge.
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 1,
  px: 1.25,
  py: 1,
};

/** `banded`: a tinted head over a hairline. */
export const bandedHeadSx: SxProps<Theme> = {
  ...(sectionHeadSx as object),
  backgroundColor: palette.secondary['10'],
  borderBottom: `1px solid ${palette.divider}`,
};

export const sectionTitleSx: SxProps<Theme> = {
  m: 0,
  fontSize: 14,
  fontWeight: 600,
  color: palette.text.primary,
};

export const sectionActionsSx: SxProps<Theme> = {
  marginLeft: 'auto',
  display: 'flex',
  // Wraps only when the buttons don't fit beside the title (a phone's four-button insurance head).
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 1,
};

/** `fillActions`, phones only: the buttons take their own row under the title, two to a row at equal
 *  width; an odd last one spans the row (CustomButton is <div><button/></div>). */
export const sectionActionsFillSx: SxObject = {
  '@media (max-width:599.95px)': {
    width: '100%',
    '& > div': { flex: '1 1 calc(50% - 8px)', minWidth: 0 },
    '& button': { width: '100%' },
  },
};

export const sectionBodySx: SxProps<Theme> = {
  p: 1.25,
  display: 'flex',
  flexDirection: 'column',
  gap: 1.5,
};

/**
 * Six fields to a row (4 / 3 / 2 on smaller screens), a hairline between
 * neighbours. The first field of each row has no rule — nth-child arithmetic
 * per breakpoint — and full-width fields opt out with `data-wide`.
 */
export const fieldGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: {
    xs: 'repeat(2, minmax(0, 1fr))',
    sm: 'repeat(3, minmax(0, 1fr))',
    md: 'repeat(4, minmax(0, 1fr))',
    lg: 'repeat(6, minmax(0, 1fr))',
  },
  columnGap: 1.5,
  rowGap: '1.5rem',
  '& > *': { pl: 1, borderLeft: `1px solid ${palette.divider}`, minWidth: 0 },
  '& > *:nth-of-type(2n+1)': { pl: { xs: 0, sm: 1 }, borderLeft: { xs: 'none', sm: `1px solid ${palette.divider}` } },
  '& > *:nth-of-type(3n+1)': { pl: { sm: 0, md: 1 }, borderLeft: { sm: 'none', md: `1px solid ${palette.divider}` } },
  '& > *:nth-of-type(4n+1)': { pl: { md: 0, lg: 1 }, borderLeft: { md: 'none', lg: `1px solid ${palette.divider}` } },
  '& > *:nth-of-type(6n+1)': { pl: { lg: 0 }, borderLeft: { lg: 'none' } },
  '& > [data-wide]': { gridColumn: '1 / -1', pl: 0, borderLeft: 'none' },
};

export const fieldLabelSx: SxProps<Theme> = {
  fontSize: 12,
  fontWeight: 400,
  color: palette.text.secondary,
  mb: 0.25,
};

export const fieldValueSx: SxProps<Theme> = {
  fontSize: 14,
  fontWeight: 500,
  color: palette.text.primary,
  overflowWrap: 'anywhere',
};

export const fieldEmptySx: SxProps<Theme> = {
  ...(fieldValueSx as object),
  fontWeight: 400,
  color: palette.neutral['50'],
};

export const listsRowSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
  gap: 1.5,
};

/** A bulleted item: a 5px dot, then the lines. */
export const itemSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 1,
  py: 0.75,
  borderBottom: `1px solid ${palette.divider}`,
  '&:last-of-type': { borderBottom: 'none', pb: 0 },
  '&:first-of-type': { pt: 0 },
  '&::before': {
    content: '""',
    width: 5,
    height: 5,
    mt: '6px',
    borderRadius: '50%',
    backgroundColor: palette.text.secondary,
    flexShrink: 0,
  },
};

export const itemHeadSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 0.75,
  fontSize: 12,
  fontWeight: 500,
  color: palette.text.primary,
};

export const itemMetaSx: SxProps<Theme> = {
  fontSize: 12,
  color: palette.text.secondary,
};

export const itemEmptySx: SxProps<Theme> = {
  fontSize: 12,
  color: palette.neutral['50'],
};

/* --- insurance card faces ------------------------------------------------- */

/**
 * Flex, not grid: a card is a FIXED shape, and 1fr tracks would stretch the
 * pair across whatever width the workspace happens to be. The slot caps its
 * own width; here they simply sit side by side and wrap.
 */
export const cardFacesSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 2,
};

/* --- payment cards (Card Info) -------------------------------------------- */

/** A cell that pairs a value with its chip. */
export const cardCellSx: SxProps<Theme> = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 0.75,
  minWidth: 0,
};

/** A medication row's drug name, over its procedure in `subLineSx`. */
export const medNameSx: SxProps<Theme> = {
  fontSize: 'inherit',
  fontWeight: 600,
};

/** The nickname under the card, or who added it under the date. */
export const subLineSx: SxProps<Theme> = {
  fontSize: 12,
  color: palette.text.secondary,
};

export const expiredSx: SxProps<Theme> = {
  color: palette.negative.main,
};

/** One quiet line under a form field. */
export const fieldHintSx: SxProps<Theme> = {
  fontSize: 12,
  color: palette.neutral['40'],
  mt: 0.5,
};

/** The "i" beside a masked card number. */
export const infoIconSx: SxProps<Theme> = {
  fontSize: 16,
  color: palette.neutral['40'],
  cursor: 'pointer',
};

export const fieldErrorSx: SxProps<Theme> = { ...fieldHintSx, color: palette.negative.main };

/** A form field that spans both columns of `formGridTwoSx`. */
export const wideFieldSx: SxProps<Theme> = {
  gridColumn: '1 / -1',
};

/* --- clinical cards ------------------------------------------------------- */

export const clinicalGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(3, minmax(0, 1fr))' },
  gap: 2,
  alignItems: 'start',
};

export const clinicalColumnSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  minWidth: 0,
};

/** Label – value rows inside a Clinical card (vitals, social history). */
export const pairListSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: 'max-content minmax(0, 1fr)',
  columnGap: 2,
  rowGap: 0.5,
  fontSize: 13,
  '& > * > span:first-of-type': { color: palette.text.secondary },
  '& span': { fontSize: 'inherit', overflowWrap: 'anywhere' },
};

export const chartCardSx: SxProps<Theme> = {
  borderRadius: '8px',
  border: `1px solid ${palette.divider}`,
  backgroundColor: palette.background.default,
};

export const chartCardHeadSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.5,
  px: 1.5,
  py: 1,
  borderBottom: `1px solid ${palette.stroke['02']}`,
  backgroundColor: palette.secondary['10'],
  borderRadius: '8px 8px 0 0',
};

export const chartCardTitleSx: SxProps<Theme> = {
  m: 0,
  flex: 1,
  fontSize: 14,
  fontWeight: 600,
  color: palette.text.primary,
};

export const chartCardBodySx: SxProps<Theme> = {
  px: 1.5,
  py: 1.25,
  fontSize: 13,
  color: palette.text.secondary,
};

/* --- section placeholder -------------------------------------------------- */

export const placeholderSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 0.75,
  py: 6,
  color: palette.text.secondary,
  fontSize: 13,
};

/* --- vitals / notes ------------------------------------------------------- */

/**
 * A chart table fills what is left of the workspace under the sticky head:
 * the rows scroll inside it and the paginator stays put at its foot
 * (`DataTable fillHeight`). The floor keeps a few rows visible on a short
 * screen — the workspace scrolls for the rest. Paper has no scrollport, so
 * the frame and its scroller unwind to their content for print.
 */
export const chartTableSx: SxProps<Theme> = {
  flex: 1,
  minHeight: 360,
  display: 'flex',
  flexDirection: 'column',
  '@media print': {
    display: 'block',
    minHeight: 0,
    '& > div, & > div > div': { height: 'auto !important', overflow: 'visible !important' },
    // A screen `minWidth` (800–1300px) is wider than the sheet: the table ran off the
    // page and the right-hand columns were cut. On paper it fits the page and wraps (KAN-1943).
    '& table': { minWidth: 0 },
    // Sheet-sized type and padding, and headings that wrap: the screen's nowrap headings and
    // 16px gutters made ten Vitals columns ~1000px wide, cutting off everything after Pulse.
    '& table .MuiTableCell-root': { padding: '6px 8px !important', fontSize: 12 },
    '& table .MuiTableCell-head': { whiteSpace: 'normal' },
  },
};

/** A date or time stays on one line: a squeezed column broke "11-02-2026" at its hyphens on
 * paper (KAN-1943). `!important`: the table's own body-cell rules outrank a cell sx. */
export const noWrapCellSx: SxProps<Theme> = { whiteSpace: 'nowrap !important' };

export const formGridTwoSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
  gap: 2,
};

/** The add/edit dialog: the fields scroll, Cancel / Save stay in view. */
export const vitalsDialogFormSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  pt: 0.5,
  maxHeight: '70vh',
};

export const vitalsDialogBodySx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  px: 0.25,
  mx: -0.25,
};

export const vitalsDialogFooterSx: SxProps<Theme> = {
  flexShrink: 0,
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: 1,
  pt: 0.5,
};

/** The save rejection beside the buttons — `DrawerFormFooter`'s alert, in a dialog. */
export const vitalsDialogErrorSx: SxProps<Theme> = {
  flex: 1,
  minWidth: { xs: '100%', sm: 180 },
  px: 1.5,
  py: 1,
  fontSize: 13,
  lineHeight: 1.5,
  borderRadius: '8px',
  color: palette.negative.main,
  backgroundColor: palette.negative['01'],
  border: `1px solid ${palette.negative['05']}`,
};

/** The fold-out under a row: every measurement's note, on the pale surface.
 * `!important`: the table's own body-cell rules outrank a cell sx. */
export const noteRowCellSx: SxProps<Theme> = {
  backgroundColor: `${palette.secondary['10']} !important`,
  p: '12px 16px !important',
  whiteSpace: 'normal !important',
};

/** The note chevron beside the kebab, both 32px so the row keeps its height. */
export const noteToggleSx: SxProps<Theme> = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 0.25,
  '& .MuiIconButton-root': { width: 32, height: 32, color: palette.primary['80'] },
  '& .MuiSvgIcon-root': { fontSize: 18 },
};

export const noteGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
  gap: 1.5,
};

export const noteBlockSx: SxProps<Theme> = {
  '& h4': { m: 0, mb: 0.25, fontSize: 14, fontWeight: 600, color: palette.text.primary },
  '& p': { m: 0, fontSize: 14, color: palette.text.secondary },
  '& p.empty': { fontStyle: 'italic', color: palette.neutral['50'] },
};

/** Long text clamps to two lines; "View" shows the rest. `!important`: the
 * table's own `.MuiTableCell-body { white-space: nowrap }` outranks a cell sx. */
export const wrapCellSx: SxProps<Theme> = {
  whiteSpace: 'normal !important',
  overflowWrap: 'anywhere',
  '& > span': clampTwo,
};

/** The full note in the View dialog, line breaks kept. */
export const noteViewTextSx: SxProps<Theme> = {
  fontSize: 14,
  lineHeight: 1.5,
  color: palette.text.primary,
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
  maxHeight: '50vh',
  overflowY: 'auto',
};

export const inactiveInfoSx: SxProps<Theme> = {
  fontSize: 15,
  color: palette.text.secondary,
  cursor: 'pointer',
};

/* --- documents ------------------------------------------------------------ */

/** Search + type filter beside the Upload button, brought down to its 32px height. */
export const documentToolbarSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  flexWrap: 'wrap',
  // The select is a MUI outlined input; `CustomInput` is a padded Box with a
  // 40px floor and no class of its own, hence the `:has` to reach it.
  '& .MuiOutlinedInput-root': { height: 32, minHeight: 0 },
  '& .MuiBox-root:has(> input)': { minHeight: 32, py: 0 },
  // Its Grid wrappers keep a 40px line box otherwise, floating the input 4px high.
  '& .MuiGrid-root': { height: 32 },
  '& input, & .MuiSelect-select': { fontSize: 14 },
};

export const documentTypeFilterSx: SxProps<Theme> = { width: { xs: '100%', sm: '10rem' } };

/* --- edit drawers --------------------------------------------------------- */

/** The drawer's frame: a scroller over a fixed foot, like the settings drawers.
 * Scroller outside, stack inside — one box doing both makes the cards flex
 * items, which shrink instead of scrolling. */
export const drawerFormSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  minHeight: 0,
  overflow: 'hidden',
};

export const drawerScrollerSx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  px: 0.25,
  mx: -0.25,
};

export const drawerStackSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 1.5,
  pb: 1,
};

/* --- vitals head: the date filter ------------------------------------------ */

/** The shared picker at the height of the sm buttons beside it: a 44px form
 * field in a 32px toolbar reads as a mistake. `&&` outranks the picker's own
 * `!important` heights, which are written for a form, not a toolbar. */
export const vitalsDateSx: SxProps<Theme> = {
  width: '13.5rem',
  '&& .MuiOutlinedInput-root, && .MuiPickersInputBase-root': { height: '32px !important', minHeight: 0 },
  // The sectioned field pads its digits 16.5px top and bottom for a 44px box.
  '&& .MuiInputBase-input, && .MuiPickersSectionList-root': { py: 0, lineHeight: '30px' },
  '&& .MuiPickersInputBase-root': { alignItems: 'center' },
  '&& .MuiPickersInputBase-sectionContent, && .MuiPickersSectionList-sectionSeparator': { fontSize: 14 },
  '&& .MuiSvgIcon-root': { fontSize: 18 },
};

/* --- print: the practice letterhead ---------------------------------------- */

/** The print-configuration header's wrapper: hidden on screen, first on paper. */
export const configLetterheadSx: SxProps<Theme> = {
  display: 'none',
  '@media print': { display: 'block', mb: 2, breakInside: 'avoid', breakAfter: 'avoid' },
};

/** Hidden on screen, the first thing on paper: whoever holds the sheet must
 * be able to say which practice produced it before reading a word of it. */
export const letterheadSx: SxProps<Theme> = {
  display: 'none',
  '@media print': {
    display: 'flex',
    alignItems: 'center',
    gap: 3,
    pb: 1.5,
    mb: 2,
    borderBottom: `2px solid ${palette.neutral['80']}`,
    breakInside: 'avoid',
    breakAfter: 'avoid',
    '& img': { height: 44, width: 'auto', flex: 'none' },
    '& h1': { m: 0, fontSize: 16, fontWeight: 600, color: palette.text.primary },
    '& p': { m: 0, fontSize: 12, lineHeight: 1.5, color: palette.text.secondary },
  },
};
