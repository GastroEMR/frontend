import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

const hairline = `1px solid ${palette.neutral['10']}`;

/** The list, then the open message; on a phone one at a time, as on the Chat page. */
export const bodySx: SxProps<Theme> = { flex: 1, minHeight: 0, display: 'flex', gap: 2 };
export const cardSx: SxProps<Theme> = {
  minHeight: 0,
  flexDirection: 'column',
  border: hairline,
  borderRadius: '12px',
  backgroundColor: palette.common.white,
  overflow: 'hidden',
};

export const messageHeadSx: SxProps<Theme> = {
  flex: 'none', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 12px', p: '10px 14px', borderBottom: hairline,
};

export const playerSx: SxProps<Theme> = { display: 'flex', alignItems: 'center', gap: '12px' };

export const linesSx: SxProps<Theme> = {
  m: 0,
  p: 0,
  listStyle: 'none',
  fontSize: 14,
  lineHeight: 1.6,
  color: palette.neutral['80'],
  '& li': { p: '4px 8px', mx: '-8px', borderRadius: '4px' },
  '& li[aria-current]': { backgroundColor: palette.primary['00'] },
  '& mark': { backgroundColor: palette.warning['02'], color: 'inherit', borderRadius: '2px', px: '2px' },
};

/** The text as the caller gets it. */
export const textBubbleSx: SxProps<Theme> = {
  maxWidth: 420,
  p: '12px 14px',
  borderRadius: '12px 12px 12px 2px',
  backgroundColor: palette.primary['00'],
  fontSize: 14,
  lineHeight: 1.5,
  color: palette.neutral['80'],
  overflowWrap: 'anywhere',
};

/** A conversation turn by turn (a call with the voice agent, a text thread): who spoke, then what was said. */
export const turnsSx: SxProps<Theme> = {
  m: 0,
  p: 0,
  listStyle: 'none',
  display: 'grid',
  gap: '8px',
  fontSize: 14,
  lineHeight: 1.5,
  color: palette.neutral['80'],
  '& li': { maxWidth: '88%', p: '8px 12px', borderRadius: '12px 12px 12px 2px', backgroundColor: palette.primary['00'], overflowWrap: 'anywhere' },
  '& li[data-who=caller], & li[data-who=patient]': { justifySelf: 'end', borderRadius: '12px 12px 2px 12px', backgroundColor: palette.neutral['05'] },
  '& li > span': { display: 'block', fontSize: 12, fontWeight: 600, color: palette.neutral['60'] },
};
