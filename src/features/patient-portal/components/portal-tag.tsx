import { Box } from '@mui/material';
import { palette } from '../../../theme/palette';

/**
 * The design's five tag tones, and what each one MEANS — not what it looks
 * like. A caller picks the meaning; this file owns the colour, so "paid" and
 * "normal" cannot drift apart into two greens.
 */
export type PortalTagTone = 'positive' | 'negative' | 'warning' | 'info' | 'accent' | 'neutral';

const TONES: Record<PortalTagTone, { fg: string; bg: string }> = {
  // Normal, Paid, Completed, Active
  positive: { fg: palette.positive['70'], bg: palette.positive['01'] },
  // Abnormal, Failed, Cancelled, Inactive, Overdue
  negative: { fg: palette.negative['70'], bg: palette.negative['01'] },
  // Worth noticing, short of alarming: a Moderate allergy
  warning: { fg: palette.warning['70'], bg: palette.warning['01'] },
  // Frequency and mode: "Once a day", "Alternate", "Virtual"
  info: { fg: palette.informative['70'], bg: palette.informative['01'] },
  // "Refill" — an action the pharmacy owes, distinct from a clinical reading
  accent: { fg: palette.purple['50'], bg: palette.purple['01'] },
  // No judgement attached: a plain label
  neutral: { fg: palette.text.secondary, bg: palette.secondary['10'] },
};

export interface PortalTagProps {
  label: string;
  tone?: PortalTagTone;
  /** The practice's own colours for this label (an appointment status's `text_color` / `background_color`): they win over `tone`. */
  colors?: { fg: string; bg: string };
}

/**
 * A status pill.
 *
 * Not `CustomButton`, not MUI `Chip`: a chip beside a control reads as a second
 * thing to click, and everything this labels is inert. It is a coloured word.
 */
export default function PortalTag({ label, tone = 'neutral', colors }: PortalTagProps) {
  const { fg, bg } = colors ?? TONES[tone];

  return (
    <Box
      component="span"
      sx={{
        display: 'inline-block',
        px: 1,
        py: 0.25,
        borderRadius: 1,
        backgroundColor: bg,
        color: fg,
        fontSize: 12,
        fontWeight: 600,
        lineHeight: 1.5,
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </Box>
  );
}
