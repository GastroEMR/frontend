import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';
import { thinScroll } from './referral-control-styles';

/*
 * Colour mapping (reference EHR → palette): hairlines #E5E5EA → neutral/10,
 * control borders #D1D1D6 → stroke/04, text #534C46/#6E655E → the warm
 * secondary ramp ('80'/'70'), near-black text → secondary/100.
 */
const hairline = `1px solid ${palette.neutral['10']}`;

export const queueSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  borderRight: hairline,
};

/** Channel tabs fill the rail and read as one divided control. */
export const channelTabsSx: SxProps<Theme> = {
  flex: 'none',
  p: '10px 10px 0',
  display: 'flex',
  '& .MuiToggleButtonGroup-root': { width: '100%', height: 34 },
  '& .MuiToggleButton-root': { flex: 1, fontSize: 12 },
};

export const searchRowSx: SxProps<Theme> = {
  flex: 'none',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  p: '10px',
};

/**
 * Squeeze CustomSearchFilter's CustomInput (40px/16px stock) down to the
 * reference 34px/14px field. The bordered shell is the inner Box holding the
 * <input> directly — NOT the outer column wrapper, which must stay unstyled.
 * The Grid layers CustomSearchFilter wraps around it are flattened so the
 * field fills the rail at the same 34px it always has.
 */
export const searchInputSx: SxProps<Theme> = {
  flex: 1,
  minWidth: 0,
  '& .MuiGrid-root, & .MuiGrid2-root': { width: '100%', height: 'auto' },
};

export const filterBadgeSx: SxProps<Theme> = {
  flex: 'none',
  '& .MuiBadge-badge': { fontSize: 10, height: 16, minWidth: 16 },
};

/** Icon-only, square at the search box's height; tinted while the filter panel is open. */
export const filterButtonSx = (open: boolean): React.CSSProperties => ({
  height: 40,
  width: 40,
  minWidth: 40,
  padding: 0,
  ...(open && { backgroundColor: palette.primary['00'], borderColor: palette.primary.main }),
});

/** The date filter under the search box: From and To side by side, each its own labelled field. */
export const dateBlockSx: SxProps<Theme> = { flex: 'none', p: '0 10px 10px' };

export const dateFieldsSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: '8px',
  alignItems: 'start',
};

export const chipsRowSx: SxProps<Theme> = {
  flex: 'none',
  display: 'flex',
  flexWrap: 'wrap',
  gap: '6px',
  p: '0 10px 10px',
};

export const chipSx = (on: boolean): SxProps<Theme> => ({
  display: 'inline-flex',
  alignItems: 'center',
  minHeight: 28,
  px: '10px',
  border: `1px solid ${on ? palette.primary.main : palette.neutral['10']}`,
  borderRadius: '9999px',
  backgroundColor: on ? palette.primary.main : palette.common.white,
  fontSize: 11,
  fontWeight: on ? 500 : 400,
  fontFamily: 'inherit',
  color: on ? palette.common.white : palette.secondary['80'],
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  '&:hover': on
    ? undefined
    : { borderColor: palette.stroke['04'], color: palette.secondary['100'] },
});

export const listSx: SxProps<Theme> = { flex: 1, minHeight: 0, overflowY: 'auto', ...thinScroll };

export const listEmptySx: SxProps<Theme> = {
  p: '20px 12px',
  textAlign: 'center',
  fontSize: 12,
  color: palette.secondary['70'],
};

/** Unread: on grey, its name and summary (`.card-text`) in grey, a dot by the name — until it is opened. */
export const cardSx = (selected: boolean, unread = false): SxProps<Theme> => ({
  position: 'relative',
  display: 'flex',
  gap: '8px',
  width: '100%',
  p: '10px',
  border: 'none',
  borderBottom: hairline,
  borderLeft: `3px solid ${selected ? palette.primary.main : 'transparent'}`,
  backgroundColor: selected ? palette.primary['00'] : unread ? palette.neutral['05'] : 'transparent',
  textAlign: 'left',
  ...(unread ? { '& .card-text': { color: palette.secondary['70'] } } : {}),
  fontFamily: 'inherit',
  cursor: 'pointer',
  '&:hover': selected
    ? undefined
    : {
        borderLeftColor: palette.primary['10'],
        backgroundColor: palette.primary['00'],
      },
});

export const cardBodySx: SxProps<Theme> = {
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
};

export const cardTopSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  flexWrap: 'wrap',
};

export const cardNameSx: SxProps<Theme> = {
  fontSize: 14,
  fontWeight: 600,
  color: palette.secondary['100'],
};

export const cardWhenSx: SxProps<Theme> = {
  ml: 'auto',
  fontSize: 11,
  color: palette.secondary['70'],
  whiteSpace: 'nowrap',
};

export const cardLineSx = (dim: boolean): SxProps<Theme> => ({
  fontSize: 12,
  color: dim ? palette.secondary['70'] : palette.secondary['80'],
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

export const cardFootSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  fontVariantNumeric: 'tabular-nums',
  fontSize: 11,
  color: palette.secondary['70'],
  // The badge is always readable: the text beside it wraps instead.
  '& > :first-of-type': { flexShrink: 0 },
};

/** Sits in the title row, right after the name. */
export const unreadDotSx: SxProps<Theme> = {
  flex: 'none',
  width: '8px',
  height: '8px',
  borderRadius: '9999px',
  backgroundColor: palette.informative['70'],
};
