import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

/** The table card splits into `table | pane` when a task is open — Jira's issue pane. */
export const worklistCardSx = (open: boolean): SxProps<Theme> => ({
  height: '100%',
  minHeight: 0,
  display: 'grid',
  gridTemplateColumns: open ? { xs: '1fr', lg: 'minmax(0, 1fr) 26rem' } : '1fr',
  gridTemplateRows: '1fr',
  gap: 1.5,
  '& > *': { minWidth: 0, minHeight: 0 },
});

export const paneSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  height: '100%',
  overflow: 'hidden',
  backgroundColor: palette.solid.white,
  border: `1px solid ${palette.stroke['02']}`,
  borderRadius: { xs: 0, lg: '12px' },
  // Below lg the pane is a full-screen sheet — header and footer pinned, the body scrolling —
  // rather than a second table-sized block pushed under the list.
  position: { xs: 'fixed', lg: 'static' },
  inset: { xs: 0, lg: 'auto' },
  zIndex: { xs: 1300, lg: 'auto' },
  boxShadow: '0 1px 3px rgba(16, 24, 40, 0.06)',
};

export const paneHeaderSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: { xs: 0.75, sm: 1 },
  px: { xs: 1.5, sm: 2 },
  py: 1.25,
  borderBottom: `1px solid ${palette.stroke['02']}`,
  backgroundColor: palette.neutral['00'],
  flexShrink: 0,
};

export const paneBodySx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  px: { xs: 1.5, sm: 2 },
  py: 2,
  display: 'flex',
  flexDirection: 'column',
  gap: 2.5,
};

/** Details card: label / value rows on a soft ground, like Jira's "Details" panel. */
export const factsCardSx: SxProps<Theme> = {
  border: `1px solid ${palette.stroke['02']}`,
  borderRadius: '10px',
  px: { xs: 1.5, sm: 2 },
  py: 0.5,
};

export const factRowSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '84px minmax(0, 1fr)', sm: '104px minmax(0, 1fr)' },
  alignItems: 'center',
  gap: { xs: 1, sm: 1.5 },
  py: 1,
  borderBottom: `1px solid ${palette.stroke['02']}`,
  '&:last-of-type': { borderBottom: 'none' },
};

/** An editable fact: looks like a value, opens a menu on click (Jira's inline pickers). */
export const factPickerSx: SxProps<Theme> = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 0.5,
  font: 'inherit',
  color: 'inherit',
  background: 'none',
  border: `1px solid transparent`,
  borderRadius: '6px',
  px: 0.75,
  py: 0.25,
  ml: -0.75,
  cursor: 'pointer',
  '&:hover': { backgroundColor: palette.neutral['05'], borderColor: palette.stroke['02'] },
  '&:focus-visible': { outline: `2px solid ${palette.primary['20']}` },
};

export const sectionLabelSx = { fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: palette.text.secondary, mb: 1 } as const;
