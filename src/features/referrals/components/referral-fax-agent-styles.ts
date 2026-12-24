import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';
import { thinScroll } from './referral-control-styles';

const hairline = `1px solid ${palette.neutral['10']}`;
/** Below this the fax and the agent no longer fit side by side next to the queue. */
const STACKED = '@media (max-width: 1180px)';

/** The fax on the left, the agent on the right, each scrolling on its own; stacked, they scroll as one. */
export const agentBodySx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.25fr)',
  gridTemplateRows: 'minmax(0, 1fr)',
  gap: '10px',
  p: '10px',
  [STACKED]: { display: 'flex', flexDirection: 'column', overflowY: 'auto', '& > section': { flex: 'none', overflow: 'visible' } },
};

/* --- The fax page --- */

export const paperWrapSx: SxProps<Theme> = {
  minHeight: 0,
  overflowY: 'auto',
  ...thinScroll,
  p: '10px',
  border: hairline,
  borderRadius: '6px',
  backgroundColor: palette.secondary['10'],
};

export const paperSx: SxProps<Theme> = {
  mt: '8px',
  p: '24px 22px 30px',
  border: `1px solid ${palette.stroke['04']}`,
  backgroundColor: palette.common.white,
  fontFamily: '"Courier New", monospace',
  fontSize: 13,
  lineHeight: 1.6,
  color: palette.neutral['80'],
  '& > strong': { fontSize: 16 },
};

export const paperRuleSx: SxProps<Theme> = { pb: '10px', mb: '12px', borderBottom: `1px solid ${palette.neutral['50']}` };

export const paperLineSx = (marked: boolean): SxProps<Theme> => ({
  display: 'flex',
  gap: '10px',
  mx: '-6px',
  p: '3px 6px',
  backgroundColor: marked ? palette.warning['02'] : 'transparent',
  '& > span': { flex: '0 0 100px', color: palette.neutral['60'] },
  '& > strong': { minWidth: 0, overflowWrap: 'anywhere' },
});

/* --- The agent panel --- */

export const agentPanelSx: SxProps<Theme> = {
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  border: hairline,
  borderRadius: '6px',
  overflow: 'hidden',
};

export const agentHeadSx: SxProps<Theme> = {
  flex: 'none',
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '8px',
  p: '10px 14px',
  borderBottom: hairline,
};

export const agentScrollSx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  ...thinScroll,
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
  p: '14px',
  '& > *': { flexShrink: 0 },
};

/** Approve stays in reach however long the proposal is. */
export const agentFootSx: SxProps<Theme> = {
  flex: 'none',
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '10px',
  p: '10px 14px',
  borderTop: hairline,
  backgroundColor: palette.common.white,
};

export const boxSx: SxProps<Theme> = { display: 'flex', flexDirection: 'column', gap: '10px' };

export const sectionHeadSx: SxProps<Theme> = { display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '4px 12px' };

export const headingSx: SxProps<Theme> = { fontSize: 14, fontWeight: 600, color: palette.neutral['80'] };
export const titleSx: SxProps<Theme> = { fontSize: 16, fontWeight: 600, color: palette.neutral['80'] };
export const textSx: SxProps<Theme> = { fontSize: 14, color: palette.neutral['80'] };
export const quietSx: SxProps<Theme> = { fontSize: 13, color: palette.neutral['60'] };
export const conflictSx: SxProps<Theme> = { fontSize: 13, fontWeight: 500, color: palette.negative['70'] };

export const fieldsSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
  gap: '10px',
};

export const checkSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '10px',
  p: '10px 12px',
  border: `1px solid ${palette.warning['02']}`,
  borderRadius: '6px',
  backgroundColor: palette.warning.bannerBackground,
  fontSize: 13,
  color: palette.warning['70'],
  '& > span': { flex: '1 1 200px' },
};

export const checkedSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  fontSize: 13,
  fontWeight: 500,
  color: palette.positive['70'],
};

export const chartOptionSx = (on: boolean): SxProps<Theme> => ({
  p: '10px 12px',
  border: `1px solid ${on ? palette.primary.main : palette.neutral['20']}`,
  borderRadius: '6px',
  backgroundColor: on ? palette.primary['00'] : palette.common.white,
  cursor: 'pointer',
  // The note lines up under the label, past the radio.
  '& > span': { display: 'block', pl: '24px' },
});

export const effectsSx: SxProps<Theme> = {
  p: '12px 14px',
  borderRadius: '6px',
  backgroundColor: palette.neutral['05'],
  fontSize: 14,
  color: palette.neutral['80'],
  '& ul': { m: '6px 0 0', pl: '18px', listStyle: 'disc' },
  '& li + li': { mt: '4px' },
};

export const resultsSx: SxProps<Theme> = {
  m: 0,
  p: 0,
  listStyle: 'none',
  fontSize: 14,
  color: palette.neutral['80'],
  '& li': { display: 'flex', gap: '8px', p: '9px 0', borderTop: hairline, overflowWrap: 'anywhere' },
  '& li > span:first-of-type': { flex: 'none', color: palette.positive['70'] },
};

export const historySx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: '76px minmax(0, 1fr)',
  gap: '6px 10px',
  fontSize: 13,
  color: palette.neutral['80'],
};

/* --- The agent at work --- */

const STILL = '@media (prefers-reduced-motion: reduce)';

/** `part` is how much is done, 0 to 1. */
export const progressSx = (part: number): SxProps<Theme> => ({
  height: 8,
  borderRadius: '999px',
  overflow: 'hidden',
  backgroundColor: palette.primary['10'],
  '&::after': {
    content: '""',
    display: 'block',
    height: '100%',
    borderRadius: 'inherit',
    backgroundColor: palette.primary['40'],
    transformOrigin: 'left',
    transform: `scaleX(${part})`,
    transition: 'transform 300ms ease-out',
    [STILL]: { transition: 'none' },
  },
});

export const spinnerSx: SxProps<Theme> = {
  border: `2px solid ${palette.primary['10']}`,
  borderTopColor: palette.primary.main,
  borderRadius: '50%',
  animation: 'agent-spin 900ms linear infinite',
  '@keyframes agent-spin': { to: { transform: 'rotate(360deg)' } },
  [STILL]: { animation: 'none' },
};

export const workStepsSx: SxProps<Theme> = {
  m: 0,
  p: 0,
  listStyle: 'none',
  fontSize: 14,
  color: palette.neutral['80'],
  '& li': { display: 'flex', alignItems: 'center', gap: '10px', p: '8px 0' },
  '& li[data-pending]': { color: palette.neutral['60'] },
  '& li > span:first-of-type': { flex: 'none', width: 16, height: 16, boxSizing: 'border-box', color: palette.positive['70'] },
};
