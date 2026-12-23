import type { ReactNode } from 'react';
import { Box } from '@mui/material';
import { palette } from '../../../theme/palette';

/**
 * The moods a chip can carry.
 *
 * Named for what they mean rather than for their colour, so a status can be
 * recoloured in one place without every call site reading as a lie.
 *
 * Two families: the settings tones (`positive`, `negative`, `warning`,
 * `informative`, `neutral`, `brand`) and the deeper-tinted ones the leads,
 * patients, referrals and schedule screens use (`success`, `critical`, `info`,
 * `yellow`, `caution`, `muted`).
 */
export type ChipTone =
  | 'positive' | 'negative' | 'warning' | 'informative' | 'neutral' | 'brand'
  | 'success' | 'critical' | 'info' | 'yellow' | 'caution' | 'muted';

export interface ChipColors {
  fill: string;
  text: string;
  border: string;
}

export interface SettingsToneChipProps {
  label: ReactNode;
  tone?: ChipTone;
  /** Explicit colours (a status master row) instead of a named tone. */
  colors?: ChipColors;
  /** Removes the fill, leaving an outlined pill. For secondary classifications. */
  outlined?: boolean;
}

/** Fill, text and border per tone, in one table so a new tone is one entry. */
const TONES: Record<ChipTone, ChipColors> = {
  positive: { fill: palette.positive['01'], text: palette.positive.main, border: palette.positive['05'] },
  negative: { fill: palette.negative['01'], text: palette.negative.main, border: palette.negative['05'] },
  warning: { fill: palette.warning['01'], text: palette.warning['70'], border: palette.warning['02'] },
  informative: { fill: palette.informative['05'], text: palette.informative['50'], border: palette.informative['40'] },
  neutral: { fill: palette.neutral['05'], text: palette.neutral['70'], border: palette.neutral['20'] },
  brand: { fill: palette.primary['00'], text: palette.primary['80'], border: palette.primary['20'] },
  success: { fill: palette.positive['01'], text: palette.positive['70'], border: palette.positive['70'] },
  critical: { fill: palette.negative['01'], text: palette.negative['70'], border: palette.negative['30'] },
  info: { fill: palette.informative['01'], text: palette.informative['70'], border: palette.informative['30'] },
  // Draft reads yellow, not the amber the warning banners use.
  yellow: { fill: palette.yellow['01'], text: palette.yellow['70'], border: palette.yellow['05'] },
  caution: { fill: palette.warning['01'], text: palette.warning['70'], border: palette.warning['70'] },
  muted: { fill: palette.secondary['20'], text: palette.secondary['90'], border: palette.secondary['30'] },
};

/**
 * A small pill carrying one classification — a status, a type, a role.
 *
 * The one pill primitive: every feature's status/priority chip is a tone map
 * over this.
 */
export default function SettingsToneChip({
  label,
  tone = 'neutral',
  colors,
  outlined = false,
}: SettingsToneChipProps) {
  const { fill, text, border } = colors ?? TONES[tone];

  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        px: 1,
        py: 0.125,
        borderRadius: '999px',
        fontSize: 12,
        fontWeight: 500,
        lineHeight: 1.5,
        whiteSpace: 'nowrap',
        maxWidth: '100%',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        color: text,
        backgroundColor: outlined ? 'transparent' : fill,
        border: `1px solid ${border}`,
      }}
    >
      {label}
    </Box>
  );
}
