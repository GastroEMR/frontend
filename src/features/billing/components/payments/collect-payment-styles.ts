import { palette } from '../../../../theme/palette';

/** The two panels on top: what was paid so far, and what is being paid now. */
export const topGridSx = { display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 } as const;

export const panelSx = (tint: string) => ({
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '12px',
  p: 2,
  backgroundColor: tint,
  minWidth: 0,
}) as const;

export const panelTitleSx = { fontSize: 15, fontWeight: 600, color: palette.text.primary } as const;
export const panelSubSx = { fontSize: 12.5, color: palette.text.secondary, mb: 1.5 } as const;

/** A small white table inside a panel. */
export const miniTableSx = {
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '8px',
  backgroundColor: palette.solid.white,
  overflow: 'hidden',
} as const;

export const miniRowSx = {
  display: 'grid',
  gridTemplateColumns: '96px minmax(0, 1fr) auto',
  gap: 1,
  px: 1.5,
  py: 1,
  fontSize: 13,
  alignItems: 'center',
  '& + &': { borderTop: `1px solid ${palette.neutral['10']}` },
} as const;

export const miniHeadSx = { ...miniRowSx, fontWeight: 600, color: palette.neutral['70'], backgroundColor: palette.stroke['02'] } as const;

/**
 * Invoices to Pay: tick, the invoice, its balance, the amount going on it. A phone has no room for four
 * columns: the amount drops to its own line under the invoice, and the heading row gives way to captions.
 */
export const pickRowSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '24px minmax(0, 1fr) auto', sm: '24px minmax(0, 1fr) 76px 116px' },
  gridTemplateAreas: { xs: '"tick inv bal" ". amt amt"', sm: '"tick inv bal amt"' },
  gap: 1.25,
  px: 1.5,
  py: 1,
  fontSize: 13,
  alignItems: 'center',
  '& + &': { borderTop: `1px solid ${palette.neutral['10']}` },
} as const;

export const pickHeadSx = {
  ...pickRowSx, display: { xs: 'none', sm: 'grid' }, fontWeight: 600, color: palette.neutral['70'], backgroundColor: palette.stroke['02'],
} as const;

/** A phone-only caption standing in for the hidden heading row. */
export const pickCaptionSx = { display: { xs: 'block', sm: 'none' }, fontSize: 11.5, fontWeight: 500, color: palette.text.secondary } as const;

/** One payment method as a big radio card; `disabled` greys it out (the wallet pays all that is due). */
export const methodSx = (on: boolean, disabled = false) => ({
  display: 'flex',
  alignItems: 'center',
  gap: 1.25,
  px: 2,
  py: 1.5,
  borderRadius: '10px',
  border: `1.5px solid ${on ? palette.primary.main : palette.neutral['10']}`,
  backgroundColor: on ? palette.primary['00'] : palette.solid.white,
  cursor: disabled ? 'not-allowed' : 'pointer',
  opacity: disabled ? 0.5 : 1,
  font: 'inherit',
  fontSize: 14,
  fontWeight: on ? 600 : 500,
  color: palette.text.primary,
  textAlign: 'left',
  width: '100%',
  transition: 'border-color 120ms, background-color 120ms',
  '&:hover': { borderColor: disabled ? palette.neutral['10'] : palette.primary.main },
  '&:focus-visible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: 2 },
}) as const;

/** The radio dot inside a method card. */
export const dotSx = (on: boolean) => ({
  width: 18,
  height: 18,
  borderRadius: '50%',
  border: `2px solid ${on ? palette.primary.main : palette.neutral['40']}`,
  boxShadow: on ? `inset 0 0 0 3px ${palette.solid.white}` : 'none',
  backgroundColor: on ? palette.primary.main : palette.solid.white,
  flexShrink: 0,
}) as const;

/** The same three columns as the card carousel: what the cards' loading skeletons stand in. */
export const cardRailSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' },
  gap: 1.5,
} as const;

/** One saved card drawn as a card. */
export const cardTileSx = (on: boolean, disabled: boolean) => ({
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  gap: 1,
  p: 1.75,
  minHeight: 128,
  borderRadius: '12px',
  border: `1.5px solid ${on ? palette.primary.main : palette.neutral['10']}`,
  backgroundColor: palette.solid.white,
  boxShadow: on ? `0 0 0 3px ${palette.primary['00']}` : 'none',
  cursor: disabled ? 'not-allowed' : 'pointer',
  opacity: disabled ? 0.55 : 1,
  font: 'inherit',
  textAlign: 'left',
  width: '100%',
  '&:hover': disabled ? {} : { borderColor: palette.primary.main },
  '&:focus-visible': { outline: `2px solid ${palette.primary.main}`, outlineOffset: 2 },
}) as const;

/** A small pill on a card: `default` (with its star), `active` (with a green dot) or `blocked` (cannot be charged). */
export const cardChipSx = (tone: 'default' | 'active' | 'blocked') => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 0.5,
  px: 0.875,
  py: 0.25,
  borderRadius: '999px',
  fontSize: 11.5,
  fontWeight: 600,
  lineHeight: 1.3,
  color: tone === 'default' ? palette.primary['80'] : tone === 'blocked' ? palette.negative.main : palette.neutral['70'],
  backgroundColor: tone === 'default' ? palette.primary['00'] : tone === 'blocked' ? palette.negative['01'] : palette.neutral['05'],
}) as const;

export const activeDotSx = { width: 6, height: 6, borderRadius: '50%', backgroundColor: palette.primary.main, flexShrink: 0 } as const;

export const brandSx = (color: string) => ({
  alignSelf: 'flex-start',
  px: 1,
  py: 0.25,
  borderRadius: '6px',
  fontSize: 11.5,
  fontWeight: 700,
  letterSpacing: '0.04em',
  color: palette.solid.white,
  backgroundColor: color,
}) as const;

export const cardNumberSx = { fontFamily: 'monospace', fontSize: 15, letterSpacing: '0.12em', color: palette.text.primary } as const;
