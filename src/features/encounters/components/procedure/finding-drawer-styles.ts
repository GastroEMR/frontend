import { palette } from '../../../../theme/palette';

/** Small uppercase heading over a run of the drawer ("Recorded here (2)", "Stricture details", "Intervention"). */
export const overlineSx = { fontSize: 12, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', color: palette.neutral['60'] } as const;

/** The grey box a panel or the Intervention block sits in. */
export const panelSx = { p: 1.5, borderRadius: '8px', border: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.neutral['05'], display: 'flex', flexDirection: 'column', gap: 1.5 } as const;

/** An Intervention sub-section's title (Polypectomy, Tattoo…), ruled underneath. */
export const groupHeadSx = {
  display: 'flex', alignItems: 'center', gap: 0.75, pb: 0.5, fontSize: 13, fontWeight: 600, color: palette.text.primary,
  borderBottom: `1px solid ${palette.neutral['10']}`,
} as const;

/** A finding already recorded at this segment. */
export const recordedCardSx = { p: 1.5, borderRadius: '8px', border: `1px solid ${palette.neutral['10']}`, backgroundColor: palette.solid.white } as const;

/** A finding's answers as label / value rows. */
export const detailListSx = { m: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 3fr)', columnGap: 1.5, rowGap: 0.5 } as const;

/** A bordered white box around a checklist (Agent(s) used, the hemostasis methods, SES-CD rows). */
export const boxedSx = { borderRadius: '8px', border: `1px solid ${palette.neutral['20']}`, backgroundColor: palette.solid.white } as const;

/** The ✕ beside a clearable select — the select's own 40px height. */
export const clearButtonSx = {
  width: 40, height: 40, flexShrink: 0, borderRadius: '8px', border: `1px solid ${palette.neutral['20']}`,
  backgroundColor: palette.solid.white, color: palette.neutral['60'], '&:hover': { color: palette.text.primary },
} as const;

/** A quiet text action on a label row (Regenerate, Clear all, Show details). */
export const textActionSx = { display: 'flex', gap: 0.5, fontSize: 12, fontWeight: 500, color: palette.neutral['60'], '&:hover': { color: palette.text.primary } } as const;

/** One 0–3 SES-CD score button. */
export const sesButtonSx = (on: boolean) => ({
  flex: 1, minWidth: 0, flexDirection: 'column', py: 0.75, px: 0.5, borderRadius: '6px',
  border: `1px solid ${on ? palette.primary['70'] : palette.neutral['20']}`,
  backgroundColor: on ? palette.primary['70'] : palette.solid.white,
  color: on ? palette.solid.white : palette.neutral['60'],
  '&:hover': on ? {} : { backgroundColor: palette.neutral['05'] },
}) as const;

/** The segment SES-CD total, toned by its grade. */
export const SES_CD_TONES = {
  Remission: { color: palette.positive['70'], bg: palette.positive['01'], border: palette.positive['05'] },
  Mild: { color: palette.warning['70'], bg: palette.warning['01'], border: palette.warning['02'] },
  Moderate: { color: palette.negative['70'], bg: palette.negative['01'], border: palette.negative['05'] },
} as const;
