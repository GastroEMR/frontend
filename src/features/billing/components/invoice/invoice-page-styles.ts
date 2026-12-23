import { palette } from '../../../../theme/palette';

/** The page: the form's steps left, the sticky summary right; one column on a phone or tablet. */
export const pageGridSx = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 340px' },
  gap: 2,
  alignItems: 'start',
} as const;

export const stepsSx = { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 } as const;

/** The summary rides along while the items scroll (wide screens only; stacked below on narrow ones). */
export const asideSx = {
  position: { lg: 'sticky' },
  top: { lg: 16 },
  display: 'flex',
  flexDirection: 'column',
  gap: 1.5,
} as const;

export const pageHeadSx = { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 } as const;

export const pageTitleSx = { fontSize: { xs: 18, sm: 22 }, fontWeight: 600, color: palette.text.primary, lineHeight: 1.2 } as const;

/** The round step number before a section title. */
export const stepBadgeSx = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 24,
  height: 24,
  borderRadius: '50%',
  fontSize: 12.5,
  fontWeight: 700,
  backgroundColor: palette.primary.main,
  color: palette.solid.white,
  flexShrink: 0,
} as const;

/** The summary's patient strip: who is billed, before any number. */
export const patientStripSx = {
  display: 'flex',
  alignItems: 'center',
  gap: 1.25,
  p: 1.5,
  borderRadius: '10px',
  backgroundColor: palette.secondary['10'],
} as const;

export const avatarDotSx = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 36,
  height: 36,
  borderRadius: '50%',
  backgroundColor: palette.primary['00'],
  color: palette.primary.main,
  flexShrink: 0,
} as const;

/** The amount the patient owes, the one figure the page exists for. */
export const dueHeroSx = {
  px: 2,
  py: 1.75,
  borderRadius: '12px',
  backgroundColor: palette.primary.main,
  color: palette.solid.white,
} as const;

/** A white card on the page; its head strip is `sectionHeadSx`. */
export const cardSx = {
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '12px',
  backgroundColor: palette.solid.white,
  overflow: 'hidden',
  minWidth: 0,
} as const;

export const sectionHeadSx = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  flexWrap: 'wrap',
  gap: 1.5,
  px: 2,
  py: 1.25,
  backgroundColor: palette.secondary['10'],
  borderBottom: `1px solid ${palette.neutral['10']}`,
} as const;

/** Label over value, two across in a fact card. */
export const infoGridSx = { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 } as const;
export const factLabelSx = { fontSize: 12, color: palette.text.secondary } as const;
export const factValueSx = { fontSize: 14, fontWeight: 500, overflowWrap: 'anywhere' } as const;

/** A timeline event's round icon, in the event's own color. */
export const eventDotSx = (tone: string) => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 32,
  height: 32,
  borderRadius: '50%',
  border: `2px solid ${tone}`,
  color: tone,
  backgroundColor: palette.solid.white,
  flexShrink: 0,
  position: 'relative',
  zIndex: 1,
} as const);
