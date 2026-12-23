import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../../theme/palette';

/* A compact CustomDialog (Check Vitals, Current Medication, Sign and Lock),
   measured off the design's `ui-modal`: a
   12px/16px head with a 16px title, 16px body, 10px between fields, 4px from
   a label to its box, and the actions under a rule 12px below the grid. The
   dialog's own content already pads 10px, so the body adds the other 6px. */
export const compactDialogSx = {
  '& .MuiDialogTitle-root': { p: '12px 16px' },
  '& .MuiDialogTitle-root .MuiTypography-root': { fontSize: 16 },
  '& .MuiDialogTitle-root .MuiIconButton-root': { m: 0, p: 0.5 },
  // MUI's DialogContent adds 20px under the actions; the design's body keeps 12px.
  '& .MuiDialogContent-root': { pb: '12px' },
  '& .MuiDialog-paper': { borderRadius: '6px' },
};

/** Scrolls once a long medication list outgrows the window. */
export const compactDialogBodySx: SxProps<Theme> = { p: '6px', maxHeight: '60vh', overflowY: 'auto' };

export const compactDialogFooterSx: SxProps<Theme> = {
  // Wraps, so three buttons drop a row on a phone instead of running off the dialog's left edge.
  display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 1,
  mx: '6px', pt: 1, borderTop: `1px solid ${palette.neutral['10']}`,
  // Phones: the buttons (CustomButton is <div><button/></div>) share a row at equal width, wrapping when they no longer fit.
  '& > div:has(> button)': { flex: { xs: '1 1 0', sm: '0 0 auto' }, minWidth: { xs: 'max-content', sm: 0 }, display: 'flex' },
  '& > div > button': { width: { xs: '100%', sm: 'auto' } },
};
