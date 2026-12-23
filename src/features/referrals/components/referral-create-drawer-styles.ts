import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

/** The drawer's content area is the scroller; the form fills it. */
export const createFormSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  minHeight: '100%',
};

export const drawerBodySx: SxProps<Theme> = {
  flex: 1,
  p: '16px 24px 20px',
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
};

/** Reference .ui-modal__foot, rendered in the drawer's fixed footer so the commit never scrolls off. */
export const drawerFootSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: '8px',
  py: '12px',
  borderTop: `1px solid ${palette.neutral['10']}`,
};

/** Channel is the first decision — it changes every field below it. */
export const channelRowSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: '20px',
  pb: '12px',
  borderBottom: `1px solid ${palette.neutral['10']}`,
};

/* --- Add attachments (reference .ref__upload) ------------------------------
   A horizontal drop zone — icon beside a two-line prompt — not a tall centred
   column: at the foot of a nine-field form, height given back is height the
   fields keep on screen. */
/* Drawer-scoped section chrome: the reference's .ref__form scopes a header
   band with a rule under it and a roomier body than the process screen. */
export const drawerSectionTitleSx: SxProps<Theme> = {
  p: '8px 12px',
  borderBottom: `1px solid ${palette.neutral['10']}`,
};

export const drawerSectionBodySx: SxProps<Theme> = {
  gap: '16px',
  p: '12px',
};
