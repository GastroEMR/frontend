import { palette } from '../../theme/palette';

/** Card body padding — dividers bleed by the same amount to reach the card's edges. */
export const CARD_PAD = { xs: 2, md: 2.5 };

/** A section card on screen: white, hairline border, soft shadow. */
export const cardSx = {
  borderRadius: '12px',
  border: `1px solid ${palette.neutral['10']}`,
  backgroundColor: palette.background.default,
  boxShadow: palette.shadow.sm,
};

export const cardHeadSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 1.5,
  px: CARD_PAD,
  py: { xs: 1.75, md: 2 },
  borderBottom: `1px solid ${palette.neutral['10']}`,
};

export const cardIconSx = {
  width: 36,
  height: 36,
  flexShrink: 0,
  borderRadius: '10px',
  display: 'grid',
  placeItems: 'center',
  backgroundColor: palette.primary['00'],
  color: palette.primary['50'],
};

/** A full-width hairline between questions inside a card. */
export const dividerSx = { height: '1px', backgroundColor: palette.neutral['10'], mx: { xs: -2, md: -2.5 } };

/** Two questions side by side, one on a phone. */
export const grid2Sx = {
  display: 'grid',
  gap: 1.75,
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(15rem, 100%), 1fr))',
};

/** Option tiles, as many across as fit. */
export const grid3Sx = {
  display: 'grid',
  gap: 1,
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(14rem, 100%), 1fr))',
};

/** Inner padding of an option tile — the "When" line under a ticked one lines up with it. */
export const TILE_PAD = { px: 1.25, py: 0.75 };

/**
 * A checklist item (immunizations, studies, conditions, procedures): no
 * border until ticked, then tinted and bordered — the tint is what says
 * "this one needs a date".
 */
export const tileSx = (checked: boolean) => ({
  ...TILE_PAD,
  borderRadius: '8px',
  border: `1px solid ${checked ? palette.primary['20'] : 'transparent'}`,
  backgroundColor: checked ? palette.primary['00'] : palette.background.default,
  transition: 'background-color 150ms, border-color 150ms',
});

/** One Type · Quantity · Number · Frequency row. */
export const habitRowSx = {
  display: 'grid',
  gap: 1,
  gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr)) auto' },
  alignItems: 'end',
  p: 1,
  borderRadius: '8px',
  border: `1px solid ${palette.neutral['10']}`,
  backgroundColor: palette.background.page,
};

/** Inline style for the small "+ Other" / "+ Add row" buttons. */
export const compactButton = { height: 28, padding: '0 10px' };

/** Inline style for a 28px icon-only button (+ / delete beside a line). */
export const squareIcon = { width: 28, height: 28, padding: 0 };
