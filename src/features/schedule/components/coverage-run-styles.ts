import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';
import type { CoverState } from '../data/coverage-run-data';

const hairline = `1px solid ${palette.neutral['10']}`;

/** "No answer" and "could not check" never share a colour with "ended": neither says the patient is not covered. */
export const COVER: Record<CoverState, { label: string; color: string }> = {
  active: { label: 'Active', color: palette.positive['70'] },
  ended: { label: 'Coverage ended', color: palette.negative['70'] },
  waiting: { label: 'No answer yet', color: palette.informative['70'] },
  failed: { label: 'Could not check', color: palette.warning['70'] },
  none: { label: 'No insurance on file', color: palette.neutral['70'] },
};

export const visitCardSx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  border: hairline,
  borderRadius: '8px',
  backgroundColor: palette.common.white,
};

export const visitHeadSx: SxProps<Theme> = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 12px', p: '8px 14px', borderBottom: hairline };

export const visitBodySx = { gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 2fr)' };

export const factsSx: SxProps<Theme> = {
  m: 0,
  fontSize: 14,
  '& > div': { display: 'flex', gap: '12px', p: '8px 0', borderTop: hairline },
  '& dt': { flex: '0 0 44%', color: palette.neutral['60'] },
  '& dd': { m: 0, minWidth: 0, fontWeight: 600, overflowWrap: 'anywhere', color: palette.neutral['80'] },
  '& dd[data-flagged]': { color: palette.warning['70'] },
};

export const noteSx = (good?: boolean): SxProps<Theme> => ({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '8px 10px',
  p: '10px 12px',
  borderRadius: '6px',
  backgroundColor: good ? palette.positive['01'] : palette.warning.bannerBackground,
  fontSize: 13,
  color: palette.neutral['70'],
  '& > span:first-of-type': { flex: 'none', color: good ? palette.positive['70'] : palette.warning['70'] },
  '& > div:first-of-type': { flex: '1 1 220px', minWidth: 0 },
  '& strong': { display: 'block', fontSize: 14, fontWeight: 600, color: good ? palette.positive['70'] : palette.warning['70'] },
});

export const amountRowSx: SxProps<Theme> = { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: '4px 12px' };
export const amountSx: SxProps<Theme> = { fontSize: 20, fontWeight: 700, color: palette.neutral['80'] };

/** The one line the front desk needs. */
export const deskSx: SxProps<Theme> = { p: '12px 14px', borderRadius: '6px', backgroundColor: palette.primary['00'], fontSize: 14, color: palette.neutral['80'] };
