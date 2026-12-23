import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../../theme/palette';

/** Panes run edge to edge; pt offsets the title divider's -10px margin. */
export const labDialogSx = { '& .MuiDialogContent-root': { p: 0, pt: '10px' } };

export const labFormSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  height: { xs: 'auto', md: '78vh' },
  maxHeight: '78vh',
};

/** Order details on the left, the tests list on the right. */
export const labBodySx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', md: '300px 1fr' },
  overflowY: { xs: 'auto', md: 'hidden' },
};

export const labDetailsPaneSx: SxProps<Theme> = {
  p: 2,
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  overflowY: 'auto',
  borderRight: { md: `1px solid ${palette.neutral['10']}` },
  borderBottom: { xs: `1px solid ${palette.neutral['10']}`, md: 'none' },
};

export const labTestsPaneSx: SxProps<Theme> = { display: 'flex', flexDirection: 'column', minHeight: 0 };

export const labTestsHeadSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1,
  px: 2,
  py: 1.25,
  borderBottom: `1px solid ${palette.neutral['10']}`,
  fontSize: 14,
  fontWeight: 600,
  color: palette.neutral['80'],
};

export const labTestsListSx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  p: 2,
  display: 'flex',
  flexDirection: 'column',
  gap: 1.5,
};

export const labFooterSx: SxProps<Theme> = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: 1.5,
  px: 2,
  py: 1.5,
  borderTop: `1px solid ${palette.neutral['10']}`,
};

/** One test / order-set entry. */
export const labEntrySx: SxProps<Theme> = {
  p: 1.25,
  display: 'flex',
  flexDirection: 'column',
  gap: 1,
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '8px',
  backgroundColor: palette.secondary['10'],
};

export const labEntryHeadSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  fontSize: 12,
  fontWeight: 600,
  color: palette.primary.main,
};

export const labEntryDeleteSx: SxProps<Theme> = { p: 0.25, color: palette.negative.main };

/** The ICD box: tinted panel with a dot before its label; red while it has an error. */
export const labIcdBoxSx = (error: boolean): SxProps<Theme> => ({
  p: 1,
  display: 'flex',
  flexDirection: 'column',
  gap: 0.5,
  borderRadius: '6px',
  border: `1px solid ${error ? palette.negative.main : palette.primary['20']}`,
  backgroundColor: error ? palette.negative['01'] : palette.primary['00'],
});

export const labIcdLabelSx: SxProps<Theme> = { display: 'flex', alignItems: 'center', gap: 0.75 };
export const labDotSx: SxProps<Theme> = { width: 8, height: 8, borderRadius: '50%', flexShrink: 0, backgroundColor: palette.primary.main };

export const labIcdHintSx = (error: boolean): SxProps<Theme> => ({
  fontSize: 11,
  fontStyle: 'italic',
  px: 0.25,
  color: error ? palette.negative.main : palette.neutral['40'],
});

export const labHintSx: SxProps<Theme> = { fontSize: 12, color: palette.neutral['40'], mt: 0.5 };
