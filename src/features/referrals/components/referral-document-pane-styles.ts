import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';
import { thinScroll } from './referral-control-styles';

/*
 * Colour mapping (reference EHR → palette): hairlines #E5E5EA → neutral/10,
 * control borders #D1D1D6 → stroke/04, text #131210/#534C46/#6E655E → the
 * warm secondary ramp ('100'/'80'/'70').
 */
const hairline = `1px solid ${palette.neutral['10']}`;
const raised = '0 1px 2px rgba(16, 24, 40, 0.12)';

export const mainSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  overflow: 'hidden',
};

/* --- Empty state --- */

export const emptySx: SxProps<Theme> = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  p: '20px',
  textAlign: 'center',
};

export const emptyTitleSx: SxProps<Theme> = {
  fontSize: 16,
  fontWeight: 600,
  lineHeight: 1.2,
  color: palette.secondary['100'],
};

export const emptyTextSx: SxProps<Theme> = {
  maxWidth: '26rem',
  fontSize: 12,
  color: palette.secondary['80'],
};

/* --- Document header --- */

export const docSx: SxProps<Theme> = { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' };

export const docHeadSx: SxProps<Theme> = {
  flex: 'none',
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '10px',
  p: '10px',
  borderBottom: hairline,
};

export const docNameSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  flexWrap: 'wrap',
  fontSize: 16,
  lineHeight: 1.2,
  fontWeight: 600,
  color: palette.secondary['100'],
};

/** What kind of record this is — a tinted pill, before the progress badges. */
export const docKindSx: SxProps<Theme> = {
  px: '8px',
  borderRadius: '9999px',
  backgroundColor: palette.primary['00'],
  fontSize: 11,
  fontWeight: 500,
  color: palette.primary.main,
};

export const docMetaSx: SxProps<Theme> = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: '10px',
  mt: '4px',
  fontSize: 12,
  color: palette.secondary['80'],
  '& > div': { display: 'flex', alignItems: 'center', gap: '6px' },
  '& > div:not(:last-child)::after': {
    content: '""',
    width: '1px',
    height: '12px',
    ml: '4px',
    backgroundColor: palette.neutral['10'],
  },
  '& dt::after': { content: '":"' },
  '& dd': { fontVariantNumeric: 'tabular-nums', color: palette.secondary['100'], m: 0 },
};

export const docBodySx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
};

/* --- Add-on split button --- */

/**
 * Process document + the Add on split button. Phones: one row of two equal halves (CustomButton is
 * <div><button/></div>, and the Add on half is a div holding that plus the caret); wider: as before.
 */
export const docActionsSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'stretch',
  gap: { xs: '8px', sm: '18px' },
  width: { xs: '100%', sm: 'auto' },
  '& > div': { flex: { xs: '1 1 0', sm: 'none' }, minWidth: 0, display: 'flex' },
  '& > div > div': { flex: 1, minWidth: 0 },
  // Both labelled buttons fill their half; the caret (it declares aria-haspopup) keeps its own width.
  '& button:not([aria-haspopup])': { width: { xs: '100%', sm: 'auto' } },
};

export const addonSx: SxProps<Theme> = { position: 'relative', display: 'flex', alignItems: 'stretch' };

export const addonCaretSx: SxProps<Theme> = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 28,
  border: 'none',
  borderLeft: `1px solid ${palette.primary['70']}`,
  borderRadius: '0 4px 4px 0',
  backgroundColor: palette.primary.main,
  color: palette.common.white,
  cursor: 'pointer',
  '&:hover': { backgroundColor: palette.primary['60'] },
  '&:disabled': { opacity: 0.5, cursor: 'not-allowed', backgroundColor: palette.primary.main },
};

export const addonItemSx = (destructive: boolean): SxProps<Theme> => ({
  fontSize: 12,
  borderRadius: '2px',
  color: destructive ? palette.negative['70'] : palette.secondary['100'],
});

/** Reference menu: 14rem panel, 4px inset, hairline + raised shadow. */
export const addonMenuPaperSx: SxProps<Theme> = {
  minWidth: '14rem',
  mt: '4px',
  border: hairline,
  borderRadius: '4px',
  boxShadow: raised,
  '& .MuiList-root': { p: '4px' },
  '& .MuiMenuItem-root': { px: '8px', py: '6px', minHeight: 'auto' },
  '& .MuiMenuItem-root:hover': { backgroundColor: palette.primary['00'] },
};

/* --- Email view --- */

export const mailBarSx: SxProps<Theme> = {
  flex: 'none',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  p: '10px',
  borderBottom: hairline,
};

export const mailSubjectSx: SxProps<Theme> = {
  fontSize: 12,
  fontWeight: 500,
  color: palette.secondary['80'],
};

export const letterSx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  ...thinScroll,
  p: '16px 20px',
  fontSize: 14,
  lineHeight: 1.66,
  color: palette.secondary['100'],
  '& p': { m: 0 },
  '& p + p, & ul': { mt: '10px' },
  '& ul': { pl: '16px', listStyle: 'disc' },
  '& li': { mb: '4px' },
};

/* --- The document strip --- */

export const docsSx: SxProps<Theme> = { flex: 'none', p: '10px', borderTop: hairline };

export const docsLeadSx: SxProps<Theme> = {
  mb: '8px',
  fontSize: 11,
  fontWeight: 500,
  color: palette.secondary['70'],
};

/* --- Fax viewer --- */

export const viewerSx: SxProps<Theme> = { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' };

export const viewerHeadSx: SxProps<Theme> = {
  flex: 'none',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  flexWrap: 'nowrap',
  minWidth: 0,
  p: '10px',
  borderBottom: hairline,
  backgroundColor: palette.common.white,
};

export const viewerCountSx: SxProps<Theme> = {
  flex: 'none',
  fontSize: 12,
  fontWeight: 500,
  color: palette.secondary['100'],
  whiteSpace: 'nowrap',
};

export const viewerTitleSx: SxProps<Theme> = {
  flex: '1 1 auto',
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: 12,
  color: palette.secondary['80'],
};

export const backLinkSx: SxProps<Theme> = {
  flex: 'none',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  p: '0 6px 0 0',
  border: 'none',
  background: 'none',
  fontFamily: 'inherit',
  fontSize: 12,
  color: palette.primary.main,
  cursor: 'pointer',
};

export const pageSx = (zoom: number, rotation: number): SxProps<Theme> => ({
  width: 'fit-content',
  m: '0 auto',
  p: '20px',
  border: `1px solid ${palette.stroke['04']}`,
  backgroundColor: palette.common.white,
  boxShadow: raised,
  transform: `scale(${zoom}) rotate(${rotation}deg)`,
  transformOrigin: 'center center',
});

export const pagerSx = (side: 'left' | 'right'): SxProps<Theme> => ({
  position: 'absolute',
  top: '50%',
  [side]: '10px',
  zIndex: 2,
  width: 34,
  height: 34,
  transform: 'translateY(-50%)',
  border: hairline,
  borderRadius: '9999px',
  backgroundColor: palette.common.white,
  color: palette.secondary['80'],
  boxShadow: raised,
  '&:hover': { color: palette.primary.main, borderColor: palette.primary.main },
  '&.Mui-disabled': { opacity: 0.4, boxShadow: 'none' },
});

export const zoomSx: SxProps<Theme> = {
  position: 'absolute',
  right: '10px',
  bottom: '10px',
  zIndex: 2,
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  p: '4px 8px',
  border: hairline,
  borderRadius: '9999px',
  backgroundColor: palette.common.white,
  boxShadow: raised,
};

export const vtoolSx: SxProps<Theme> = {
  flex: 'none',
  width: 28,
  height: 28,
  border: '1px solid transparent',
  borderRadius: '4px',
  color: palette.secondary['80'],
  '&:hover': { borderColor: palette.stroke['04'], color: palette.primary.main },
};

export const vcountSx: SxProps<Theme> = {
  fontVariantNumeric: 'tabular-nums',
  fontSize: 11,
  color: palette.secondary['80'],
  whiteSpace: 'nowrap',
};

/** A sent fax's comments, under the document: what the sender wrote with it. */
export const docNoteSx: SxProps<Theme> = {
  flexShrink: 0,
  px: 2,
  py: 1.5,
  borderTop: `1px solid ${palette.neutral['10']}`,
  fontSize: 13,
  color: palette.text.primary,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
};
