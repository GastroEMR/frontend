import { palette } from '../../../theme/palette';
import { hiddenScrollbarSx } from '../../../theme/scrollbar';

/** The Clinical data rail (design `css/components/clinical-rail.css`, `encv__*`). */
const border = `1px solid ${palette.neutral['10']}`;

export const railSx = { height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, borderRadius: '12px', border, backgroundColor: palette.solid.white } as const;
export const railTitleSx = { display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 1, borderBottom: border } as const;
export const railBodySx = { flex: 1, minHeight: 0, overflowY: 'auto', p: 1.5, display: 'flex', flexDirection: 'column', gap: 1.25, ...hiddenScrollbarSx } as const;

/** The single Expand all / Collapse all link. */
export const railActionSx = {
  flexShrink: 0, px: 1, py: 0.5, borderRadius: '6px', fontSize: 12, fontWeight: 500, color: palette.primary.main,
  '&:hover': { backgroundColor: palette.secondary['10'] },
} as const;

// flexShrink 0: in the rail's flex column a card must keep its full height and let the rail scroll.
export const cardSx = { border, borderRadius: '10px', backgroundColor: palette.solid.white, overflow: 'hidden', flexShrink: 0 } as const;
export const cardHeadSx = (open: boolean) => ({ display: 'flex', alignItems: 'center', gap: 0.75, pl: 1.5, pr: 0.75, py: 0.75, borderBottom: open ? border : 'none' }) as const;
export const cardTitleSx = { fontSize: 13.5, fontWeight: 600, color: palette.text.primary, lineHeight: 1.3 } as const;
/** A dot beside the heading, not a count: the rail is read to find out WHICH
 *  sections the chart has something in, and fourteen numbers down a column is
 *  fourteen things to read for that one answer. */
export const cardDotSx = { width: 5, height: 5, borderRadius: '50%', backgroundColor: palette.negative.main, flexShrink: 0 } as const;

export const caretSx = (open: boolean) => ({
  width: 28, height: 28, borderRadius: '6px', color: palette.text.disabled,
  '& .material-symbols-outlined': { transition: 'transform 120ms ease-out', transform: open ? 'rotate(180deg)' : 'none' },
  '&:hover': { backgroundColor: palette.secondary['10'], color: palette.text.primary },
}) as const;

/** Copy (the section's) — always visible; turns green with "Copied" for a moment. */
export const copySx = (copied: boolean) => ({
  flexShrink: 0, gap: 0.5, px: 0.75, py: 0.375, borderRadius: '6px', fontSize: 11.5, fontWeight: 500,
  color: copied ? palette.positive['70'] : palette.text.secondary,
  '& svg': { fontSize: 14 },
  '&:hover': { backgroundColor: palette.secondary['10'], color: copied ? palette.positive['70'] : palette.text.primary },
}) as const;

export const itemsSx = { listStyle: 'none', m: 0, p: 1.5, display: 'flex', flexDirection: 'column', gap: 1.25 } as const;

/** One row: number · text · copy, the meta line under the text. The copy shows on hover (always on touch). */
export const itemSx = {
  display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', columnGap: 1, rowGap: 0.25, alignItems: 'baseline',
  '& .rail-item-copy': { opacity: 0, transition: 'opacity 120ms ease-out' },
  '&:hover .rail-item-copy, & .rail-item-copy:focus-visible, & .rail-item-copy.is-copied': { opacity: 1 },
  '& .rail-item-edit': { opacity: 0, transition: 'opacity 120ms ease-out' },
  '&:hover .rail-item-edit, & .rail-item-edit:focus-visible': { opacity: 1 },
  '@media (hover: none)': { '& .rail-item-copy, & .rail-item-edit': { opacity: 1 } },
} as const;
export const itemNumSx = { fontSize: 12, color: palette.text.disabled, fontVariantNumeric: 'tabular-nums' } as const;
export const itemTextSx = { fontSize: 12.5, color: palette.text.primary, lineHeight: 1.4, overflowWrap: 'anywhere' } as const;
export const itemMetaSx = { gridColumn: '2 / -1', fontSize: 11.5, color: palette.text.secondary, lineHeight: 1.4 } as const;

export const itemCopySx = (copied: boolean) => ({
  alignSelf: 'center', width: 24, height: 24, borderRadius: '6px', color: copied ? palette.positive['70'] : palette.text.disabled,
  '& svg': { fontSize: 14 },
  '&:hover': { backgroundColor: palette.secondary['10'], color: copied ? palette.positive['70'] : palette.text.primary },
}) as const;

/** A row's delete: red, so it stands apart from copy and edit. */
export const itemDeleteSx = {
  ...itemCopySx(false), color: palette.negative['70'],
  '&:hover': { backgroundColor: palette.negative['05'], color: palette.negative['70'] },
} as const;

export const emptySx = { px: 1.5, py: 1.25, fontSize: 12.5, color: palette.text.secondary } as const;

/** Where a section's rows came from ("This visit", "From triage on …"), under its heading. */
export const noteSx = { px: 1.5, pt: 1, fontSize: 11.5, color: palette.text.secondary } as const;
/** A past visit's Draft / Signed / Closed beside its heading. */
export const tagSx = {
  flexShrink: 0, px: 0.75, py: 0.125, borderRadius: '6px', fontSize: 11, fontWeight: 500,
  color: palette.text.secondary, backgroundColor: palette.secondary['10'],
} as const;
/** The card's foot: "Show all N", or the lines of the rest loading. */
export const footSx = { px: 1, pb: 1 } as const;
