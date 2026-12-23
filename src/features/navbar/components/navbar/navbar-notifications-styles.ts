import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../../theme/palette';

export const bellBadgeSx: SxProps<Theme> = {
  '& .MuiBadge-badge': { fontSize: 10, height: 16, minWidth: 16 },
};

export const menuPaperSx: SxProps<Theme> = {
  width: 400,
  maxWidth: 'calc(100vw - 32px)',
  maxHeight: 480,
  mt: 1,
  borderRadius: 2,
  display: 'flex',
  flexDirection: 'column',
};

export const headerSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  px: 2,
  py: 1.5,
  borderBottom: `1px solid ${palette.neutral['10']}`,
};

export const headerTitleSx: SxProps<Theme> = { fontSize: 15, fontWeight: 600, color: palette.text.primary };

export const headerCountSx: SxProps<Theme> = {
  px: 0.75,
  borderRadius: 10,
  fontSize: 11,
  fontWeight: 600,
  lineHeight: '18px',
  color: palette.primary['50'],
  backgroundColor: palette.primary['10'],
};

export const markAllSx: SxProps<Theme> = {
  ml: 'auto',
  p: 0,
  minWidth: 0,
  fontSize: 12,
  fontWeight: 600,
  textTransform: 'none',
  color: palette.primary['50'],
  '&:hover': { backgroundColor: 'transparent', textDecoration: 'underline' },
};

export const listSx: SxProps<Theme> = { overflowY: 'auto', py: 0.5 };

/** The next page on its way, under the rows already shown. */
// A notification row's height (title, one body line, time), so the loader takes the space a row would.
export const loadingMoreSx: SxProps<Theme> = { display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 82 };

export const rowSx = (isUnread: boolean): SxProps<Theme> => ({
  display: 'flex',
  alignItems: 'flex-start',
  gap: 1.5,
  px: 2,
  py: 1.25,
  whiteSpace: 'normal',
  backgroundColor: isUnread ? palette.secondary['10'] : 'transparent',
  '&:hover': { backgroundColor: palette.neutral['05'] },
});

export const rowTextSx: SxProps<Theme> = { flex: 1, minWidth: 0 };

export const rowTitleSx = (isUnread: boolean): SxProps<Theme> => ({
  fontSize: 13,
  fontWeight: isUnread ? 600 : 500,
  color: palette.text.primary,
});

export const rowBodySx: SxProps<Theme> = {
  mt: 0.25,
  fontSize: 13,
  color: palette.text.secondary,
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
};

export const rowTimeSx: SxProps<Theme> = { mt: 0.5, fontSize: 11, color: palette.neutral['50'] };

export const unreadDotSx: SxProps<Theme> = {
  flexShrink: 0,
  mt: 0.75,
  width: 8,
  height: 8,
  borderRadius: '50%',
  backgroundColor: palette.primary['50'],
};

export const emptySx: SxProps<Theme> = {
  py: 5,
  px: 2,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 1,
  color: palette.neutral['40'],
};

export const emptyTextSx: SxProps<Theme> = { fontSize: 13, color: palette.text.secondary };
