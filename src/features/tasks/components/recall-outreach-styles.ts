import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

const hairline = `1px solid ${palette.neutral['10']}`;

/** The list region is not a flex box; the agent's bar and the table under it share its height. */
export const outreachSx: SxProps<Theme> = { height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column', gap: '10px' };
export const outreachTableSx: SxProps<Theme> = { flex: 1, minHeight: 0 };

export const barSx: SxProps<Theme> = {
  flex: 'none', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 12px', p: '10px 14px', border: hairline, borderRadius: '8px', backgroundColor: palette.common.white,
};
export const barTextSx: SxProps<Theme> = { flex: '1 1 320px', minWidth: 0, '& p': { maxWidth: '88ch' } };
export const typeSelectSx: SxProps<Theme> = { width: 250, maxWidth: '100%' };

/** Main part and side part of an outreach screen. */
export const outreachBodySx = { gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)' };

export const linkSx: SxProps<Theme> = {
  p: 0, border: 0, background: 'none', font: 'inherit', fontWeight: 600, color: 'primary.main', cursor: 'pointer', textAlign: 'left',
};

export const figuresSx: SxProps<Theme> = {
  m: 0, display: 'flex', flexWrap: 'wrap', gap: '8px 48px',
  '& > div': { display: 'flex', flexDirection: 'column-reverse' },
  '& dt': { fontSize: 13, color: palette.neutral['60'] },
  '& dd': { m: 0, fontSize: 20, fontWeight: 700, color: palette.neutral['80'] },
};

export const leftOutSx: SxProps<Theme> = { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px', pt: '10px', borderTop: hairline };
export const reasonSx: SxProps<Theme> = { fontSize: 14, fontWeight: 500, color: palette.warning['70'] };

/** The email as the patient reads it: line breaks as typed. */
export const emailSx: SxProps<Theme> = {
  p: '14px', border: hairline, borderRadius: '6px', fontSize: 14, lineHeight: 1.5, color: palette.neutral['80'], whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
};

export const urgentSx: SxProps<Theme> = {
  display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 10px', p: '10px 12px', borderRadius: '6px', backgroundColor: palette.negative['01'], fontSize: 14, color: palette.negative['70'],
  '& > div:first-of-type': { flex: '1 1 260px' },
};

export const quoteSx: SxProps<Theme> = { m: 0, p: '12px 14px', borderRadius: '6px', backgroundColor: palette.neutral['05'], fontSize: 14, lineHeight: 1.5, color: palette.neutral['80'] };
