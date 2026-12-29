import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

export const messageRowSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: '8px minmax(0, 1fr) auto',
  columnGap: 1.25,
  alignItems: 'center',
  px: 2.5,
  py: 1.5,
  borderBottom: `1px solid ${palette.stroke['02']}`,
  color: 'inherit',
  textDecoration: 'none',
  '&:hover': { backgroundColor: palette.neutral['05'] },
};

export const unreadDotSx = (unread: boolean): SxProps<Theme> => ({
  gridRow: '1 / span 2',
  width: 8,
  height: 8,
  borderRadius: '50%',
  backgroundColor: unread ? palette.positive.main : 'transparent',
});

export const messageNameSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  minWidth: 0,
  fontSize: 14,
  fontWeight: 600,
  color: palette.neutral['80'],
  '& > span:first-of-type': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
};

export const messageWhenSx: SxProps<Theme> = { fontSize: 12, color: palette.neutral['50'], whiteSpace: 'nowrap' };

export const messagePreviewSx: SxProps<Theme> = {
  fontSize: 13,
  color: palette.neutral['60'],
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

export const unreadCountSx: SxProps<Theme> = {
  justifySelf: 'end',
  minWidth: 20,
  height: 20,
  px: 0.75,
  borderRadius: '999px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: 11,
  fontWeight: 600,
  color: palette.primary.contrastText,
  backgroundColor: palette.primary.main,
};

export const viewAllSx: SxProps<Theme> = {
  fontSize: 13,
  fontWeight: 500,
  color: palette.primary['80'],
  textDecoration: 'none',
  '&:hover': { textDecoration: 'underline' },
};

export const quickActionsSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 1.5,
  p: 2.5,
};

/** Quick actions as a strip above the schedule: one wrapping row, tighter. */
export const quickActionsStripSx: SxProps<Theme> = { ...(quickActionsSx as object), py: 1.5 };

export const quickActionTileSx: SxProps<Theme> = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 1,
  px: 1.5,
  py: 1.25,
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '8px',
  fontSize: 13,
  fontWeight: 500,
  color: palette.neutral['80'],
  textDecoration: 'none',
  '&:hover': { backgroundColor: palette.neutral['05'], borderColor: palette.neutral['20'] },
};

/** Over the tiles of what the AI agents did alone. */
export const doneHeadSx: SxProps<Theme> = { px: 2.5, fontSize: 13, fontWeight: 600, color: palette.neutral['60'] };
