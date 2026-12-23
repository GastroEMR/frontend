import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

/** Styles only the live SRFax queue and pane use; the rest reuse the referral sheets. */

const hairline = `1px solid ${palette.neutral['10']}`;

/** The card's leading mark: the patient's avatar once assigned, a fax glyph before. */
export const faxGlyphSx = (tone: 'new' | 'muted' | 'problem'): SxProps<Theme> => ({
  flex: 'none',
  width: 28,
  height: 28,
  borderRadius: '9999px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor:
    tone === 'problem' ? palette.negative['01'] : tone === 'new' ? palette.informative['01'] : palette.secondary['10'],
  color: tone === 'problem' ? palette.negative['70'] : tone === 'new' ? palette.informative['70'] : palette.secondary['70'],
});

export const cardProblemSx: SxProps<Theme> = {
  fontSize: 11,
  color: palette.negative['70'],
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

export const loadMoreSx: SxProps<Theme> = {
  display: 'flex',
  justifyContent: 'center',
  p: '12px',
};

/* --- Pane --- */

/** One line under the header saying what the desk should know about this fax. */
export const bannerSx = (tone: 'info' | 'warning' | 'critical'): SxProps<Theme> => {
  const colors = {
    info: { fill: palette.informative['01'], border: palette.informative['30'], text: palette.informative['70'] },
    warning: { fill: palette.warning['01'], border: palette.warning['02'], text: palette.warning['70'] },
    critical: { fill: palette.negative['01'], border: palette.negative['30'], text: palette.negative['70'] },
  }[tone];
  return {
    flex: 'none',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    m: '10px 10px 0',
    p: '8px 12px',
    border: `1px solid ${colors.border}`,
    borderRadius: '6px',
    backgroundColor: colors.fill,
    color: colors.text,
    fontSize: 12,
    '& strong': { fontWeight: 600 },
  };
};

/** A banner's button, pushed to its right edge. */
export const bannerActionSx: SxProps<Theme> = { ml: 'auto', flex: 'none' };

/** The PDF fills the pane in the browser's own viewer. */
/** What was faxed out from this one — forwards and rejection notices, newest first. */
export const sentListSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
  m: '10px 10px 0',
  p: '8px 10px',
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '6px',
  fontSize: 12,
  color: palette.secondary['80'],
  '& .failed': { color: palette.negative['70'] },
};

export const frameSx: SxProps<Theme> = {
  position: 'relative',
  flex: 1,
  minHeight: 0,
  display: 'flex',
  m: '10px',
  border: hairline,
  borderRadius: '6px',
  overflow: 'hidden',
  backgroundColor: palette.secondary['10'],
  '& iframe': { flex: 1, width: '100%', border: 0 },
};

/** Stand-in for the PDF when there is none to show (still fetching, failed). */
export const framePlaceholderSx: SxProps<Theme> = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  p: '24px',
  textAlign: 'center',
  fontSize: 13,
  color: palette.secondary['70'],
};
