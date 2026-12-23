import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

/** The tint behind a tile's icon. */
export type StatTone = 'brand' | 'info' | 'warning' | 'neutral' | 'critical';

/**
 * Tiles in one row from `md`; below it a swipeable one-row carousel (snaps tile by tile), so a table
 * under the tiles keeps the screen. Print lays them out flat again.
 */
export const tileSliderSx = (columns: number): SxProps<Theme> => ({
  flexShrink: 0,
  display: 'grid',
  gridTemplateColumns: { md: `repeat(${columns}, minmax(0, 1fr))` },
  gridAutoFlow: { xs: 'column', md: 'row' },
  gridAutoColumns: { xs: 'minmax(9.5rem, 42%)', md: 'auto' },
  overflowX: { xs: 'auto', md: 'visible' },
  scrollSnapType: { xs: 'x mandatory', md: 'none' },
  scrollbarWidth: 'none',
  '&::-webkit-scrollbar': { display: 'none' },
  '& > *': { scrollSnapAlign: 'start' },
  '@media print': { gridAutoFlow: 'row', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, overflow: 'visible' },
});

/** Four across by default; a screen with three figures asks for three so they fill the row. `slider`: see `tileSliderSx`. */
export const statGridSx = (columns = 4, slider = false): SxProps<Theme> => (slider
  ? { ...(tileSliderSx(columns) as object), gap: { xs: 1.5, md: 2 } }
  : {
    display: 'grid',
    gridTemplateColumns: { xs: columns === 1 ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))', md: `repeat(${columns}, minmax(0, 1fr))` },
    gap: 2,
  });

export const statTileSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 2,
  px: 2.5,
  py: 2,
  backgroundColor: palette.solid.white,
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '12px',
  color: 'inherit',
  textDecoration: 'none',
};

/**
 * A carousel tile below `md` is narrow: the icon sits beside the label and the figure takes the full
 * width under them, so a long amount never runs under the icon. The text box goes `display: contents`
 * so its label / value / meta are laid out by this grid.
 */
export const statTileStackedSx: SxProps<Theme> = {
  display: { xs: 'grid', md: 'flex' },
  // `minmax(0, …)`: a bare `1fr` grows to its content and shoved the icon off the tile's right edge.
  gridTemplateColumns: 'minmax(0, 1fr) auto',
  alignItems: 'center', // the label sits on the icon's centre line
  columnGap: 1,
  rowGap: 0.5,
  '& > :first-of-type': { display: { xs: 'contents', md: 'block' } },
  // `:first-child`, not `:first-of-type`: the value is the first <p>, so `of-type` left it out of the full row
  // and it landed in the label's column — only a tile with a meta line (a second <p>) laid out as intended.
  '& > :first-of-type > :not(:first-child)': { gridColumn: '1 / -1' },
  '& > :last-child': { gridColumn: 2, gridRow: 1 },
};

/** `dense`: about two-thirds the height. */
export const statTileDenseSx: SxProps<Theme> = { px: 2, py: 1.25, borderRadius: '10px' };

export const statTileLinkSx: SxProps<Theme> = {
  ...(statTileSx as object),
  cursor: 'pointer',
  '&:hover': { borderColor: palette.primary['30'] },
};

export const statLabelRowSx: SxProps<Theme> = { display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0 };

/** The tile's "i": the brand colour, no padding, so it sits on the label's line without growing the tile. */
export const statInfoSx: SxProps<Theme> = {
  p: 0,
  color: palette.primary['50'],
  '@media print': { display: 'none' },
};

export const statLabelSx: SxProps<Theme> = {
  fontSize: 13,
  fontWeight: 500,
  color: palette.neutral['50'],
};

export const statValueSx: SxProps<Theme> = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 0.5,
  fontSize: 26,
  fontWeight: 600,
  lineHeight: 1.2,
  color: palette.neutral['80'],
};

const STAT_TINT: Record<StatTone, { fill: string; color: string }> = {
  brand: { fill: palette.primary['00'], color: palette.primary.main },
  info: { fill: palette.informative['01'], color: palette.informative['70'] },
  warning: { fill: palette.warning['01'], color: palette.warning['70'] },
  neutral: { fill: palette.neutral['05'], color: palette.neutral['60'] },
  critical: { fill: palette.negative['01'], color: palette.negative.main },
};

export const statIconDenseSx: SxProps<Theme> = { p: 0.75, borderRadius: '8px' };

export const statIconSx = (tone: StatTone): SxProps<Theme> => ({
  display: 'inline-flex',
  flexShrink: 0,
  p: 1.25,
  borderRadius: '10px',
  backgroundColor: STAT_TINT[tone].fill,
  color: STAT_TINT[tone].color,
});
