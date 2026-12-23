import { palette } from '../../../../theme/palette';

/** A bordered panel inside the Discharge card (criteria, latest score, the decision, the signed panel). */
export const panelSx = { p: 1.5, borderRadius: '8px', border: `1px solid ${palette.neutral['10']}` } as const;

/** Green once the latest Aldrete clears the threshold, amber below it. */
export const scoreTone = (meets: boolean) => (meets
  ? { bg: palette.positive['01'], fg: palette.positive['70'], line: palette.positive['70'] }
  : { bg: palette.warning['01'], fg: palette.warning['70'], line: palette.warning['02'] });

/** "Meets Threshold" / "Below Threshold" under the score — the encounter's small badge, toned. */
export const thresholdBadgeSx = (tone: ReturnType<typeof scoreTone>) => ({
  display: 'inline-block', mt: 0.5, fontSize: 11, fontWeight: 600, px: 0.75, py: 0.25, borderRadius: '6px',
  backgroundColor: palette.solid.white, color: tone.fg, border: `1px solid ${tone.line}`,
}) as const;
