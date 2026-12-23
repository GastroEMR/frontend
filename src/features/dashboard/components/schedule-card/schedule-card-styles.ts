import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../../theme/palette';
import type { StatusTone } from '../../types';

/** One minute = one pixel. */
export const PX_PER_MIN = 1;
export const GUTTER = 72;

export const dayBarSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 1,
  px: { xs: 1.5, sm: 2.5 },
  py: 1,
  borderBottom: `1px solid ${palette.neutral['10']}`,
  fontSize: 13,
  color: palette.neutral['60'],
};

export const dayLabelSx: SxProps<Theme> = { fontSize: 14, fontWeight: 600, color: palette.neutral['80'] };

export const navButtonSx: SxProps<Theme> = { p: 0.25, color: palette.neutral['60'] };

export const gridSx = (height: number): SxProps<Theme> => ({
  position: 'relative',
  height,
  mx: 2.5,
  my: 1.5,
});

export const hourRuleSx = (top: number): SxProps<Theme> => ({
  position: 'absolute',
  left: 0,
  right: 0,
  top,
  borderTop: `1px solid ${palette.neutral['10']}`,
  '& > span': {
    position: 'absolute',
    top: -8,
    left: 0,
    width: GUTTER - 12,
    textAlign: 'right',
    fontSize: 11,
    color: palette.neutral['50'],
    backgroundColor: palette.solid.white,
  },
});

const bandBase = (top: number, height: number) => ({
  position: 'absolute' as const,
  left: GUTTER,
  right: 0,
  top,
  height,
  pointerEvents: 'none',
});

export const offBandSx = (top: number, height: number): SxProps<Theme> => ({
  ...bandBase(top, height),
  backgroundImage: `repeating-linear-gradient(135deg, ${palette.neutral['05']} 0 6px, ${palette.neutral['10']} 6px 7px)`,
});

export const blockedBandSx = (top: number, height: number): SxProps<Theme> => ({
  ...bandBase(top, height),
  backgroundColor: palette.negative['01'],
  borderLeft: `3px solid ${palette.negative['30']}`,
  px: 1,
  fontSize: 12,
  fontWeight: 500,
  color: palette.negative['70'],
  overflow: 'hidden',
});

export const TONE_STYLE: Record<StatusTone, { fill: string; edge: string }> = {
  success: { fill: palette.positive['01'], edge: palette.positive['70'] },
  brand: { fill: palette.primary['00'], edge: palette.primary.main },
  info: { fill: palette.informative['01'], edge: palette.informative['70'] },
  warning: { fill: palette.warning['01'], edge: palette.warning['50'] },
  critical: { fill: palette.negative['01'], edge: palette.negative.main },
  neutral: { fill: palette.neutral['05'], edge: palette.neutral['40'] },
};

export const blockSx = (
  geometry: { top: number; height: number; lane: number; lanes: number },
  tone: StatusTone,
  isVoid: boolean,
): SxProps<Theme> => ({
  position: 'absolute',
  top: geometry.top,
  height: Math.max(geometry.height, 18),
  left: `calc(${GUTTER}px + (100% - ${GUTTER}px) * ${geometry.lane / geometry.lanes})`,
  width: `calc((100% - ${GUTTER}px) / ${geometry.lanes} - 4px)`,
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  px: 1,
  boxSizing: 'border-box',
  borderRadius: '6px',
  backgroundColor: TONE_STYLE[tone].fill,
  borderLeft: `3px solid ${TONE_STYLE[tone].edge}`,
  fontSize: 12,
  lineHeight: 1,
  color: palette.neutral['80'],
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  opacity: isVoid ? 0.72 : 1,
  '& .name': { fontWeight: 600, textDecoration: isVoid ? 'line-through' : 'none' },
  '& .why': { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', color: palette.neutral['60'] },
  '& .time, & .status': { color: palette.neutral['50'], flexShrink: 0 },
});

export const nowLineSx = (top: number): SxProps<Theme> => ({
  position: 'absolute',
  left: GUTTER - 6,
  right: 0,
  top,
  borderTop: `2px solid ${palette.primary.main}`,
  pointerEvents: 'none',
  '&::before': {
    content: '""',
    position: 'absolute',
    left: -3,
    top: -5,
    width: 8,
    height: 8,
    borderRadius: '50%',
    backgroundColor: palette.primary.main,
  },
  '& > span': {
    position: 'absolute',
    right: 0,
    top: -9,
    px: 0.75,
    borderRadius: '4px',
    fontSize: 11,
    fontWeight: 600,
    color: palette.primary.contrastText,
    backgroundColor: palette.primary.main,
  },
});
