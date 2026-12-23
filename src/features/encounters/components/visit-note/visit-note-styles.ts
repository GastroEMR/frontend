import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../../theme/palette';

/** The mark the note will carry, on the pale green ground the design gives it. */
export const signatureBoxSx: SxProps<Theme> = {
  border: `1px solid ${palette.positive['05']}`, borderRadius: '8px',
  backgroundColor: palette.positive['01'], p: 1.5, minHeight: 116,
};

export const signatureMarkSx: SxProps<Theme> = {
  // A hand rather than the UI face: a signature that looks like the rest of
  // the form reads as one more field, not as a mark somebody made.
  fontFamily: '"Segoe Script", "Brush Script MT", "Snell Roundhand", cursive',
  fontSize: 24, color: palette.text.primary, lineHeight: 1.6,
  pb: 1, mb: 1, borderBottom: `1px solid ${palette.positive['05']}`,
  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
};

export const signatureMetaSx: SxProps<Theme> = { fontSize: 12, color: palette.text.secondary };

/** The footer's signed line, where the empty-section count sits while it is a draft. */
/** One line, cut with "…" — spread into an `sx` beside a `title` that holds the whole text. */
export const oneLineSx = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const;

export const signedLineSx: SxProps<Theme> ={ fontSize: 12.5, color: palette.positive['70'], fontWeight: 500 };

/** One diagnosis / one charge line of the coding card. */
export const codingRowSx: SxProps<Theme> = {
  border: `1px solid ${palette.neutral['10']}`, borderRadius: '8px', p: 1.25, mb: 1, backgroundColor: palette.solid.white,
};

/** The sequence / line number badge (the diagnosis number a pointer names). */
export const codingBadgeSx: SxProps<Theme> = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: 24, height: 24, px: 0.5, borderRadius: '6px',
  fontSize: 12, fontWeight: 600, color: palette.primary['80'], backgroundColor: palette.primary['00'], flexShrink: 0,
};

/** What the server still misses before the note can be signed. */
export const codingCautionSx: SxProps<Theme> = {
  display: 'flex', alignItems: 'center', gap: 0.75, fontSize: 12.5, color: palette.warning['70'],
  backgroundColor: palette.warning['01'], border: `1px solid ${palette.warning['02']}`, borderRadius: '6px', px: 1, py: 0.5, mt: 1,
};
