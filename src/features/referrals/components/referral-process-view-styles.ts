import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';
import { thinScroll } from './referral-control-styles';

const hairline = `1px solid ${palette.neutral['10']}`;

/** Full-screen step on the page-grey canvas — panels need a ground to sit on. */
export const processSx: SxProps<Theme> = {
  position: 'fixed',
  inset: 0,
  zIndex: 1250,
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
  p: { xs: '8px', md: '12px 20px 20px' },
  backgroundColor: palette.neutral['05'],
  overflow: 'hidden',
};

export const processHeadSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
};

/** One tab per patient in the fax, under the header; scrolls sideways when there are many. */
export const processTabsSx: SxProps<Theme> = {
  display: 'flex',
  overflowX: 'auto',
  pb: '2px',
};

export const processTitleSx: SxProps<Theme> = {
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  fontSize: 16,
  lineHeight: 1.2,
  fontWeight: 500,
  color: palette.secondary['100'],
  whiteSpace: 'nowrap',
};

/* --- The OCR scrim --- */

export const scanScrimSx: SxProps<Theme> = {
  position: 'fixed',
  inset: 0,
  zIndex: 1400,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  p: '12px',
  backgroundColor: 'rgba(13, 13, 13, 0.45)',
};

export const scanCardSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '12px',
  width: 'min(34rem, 100%)',
  p: '24px 20px',
  borderRadius: '8px',
  backgroundColor: palette.common.white,
  boxShadow: '0 12px 32px rgba(16, 24, 40, 0.18)',
  textAlign: 'center',
};

/** Drawn, not iconised: a brand-green ring fading to nothing reads as motion. */
export const scanRingSx: SxProps<Theme> = {
  width: '5rem',
  height: '5rem',
  borderRadius: '9999px',
  background: `conic-gradient(from 90deg, ${palette.primary['00']} 0deg, ${palette.primary.main} 300deg, ${palette.primary['00']} 360deg)`,
  mask: 'radial-gradient(farthest-side, transparent calc(100% - 0.5rem), #000 calc(100% - 0.5rem + 1px))',
  animation: 'referral-scan-spin 0.9s linear infinite',
  '@keyframes referral-scan-spin': { to: { transform: 'rotate(360deg)' } },
  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
};

export const scanTitleSx: SxProps<Theme> = {
  fontSize: 14,
  fontWeight: 600,
  color: palette.secondary['100'],
};

export const scanStepSx: SxProps<Theme> = { fontSize: 12, color: palette.secondary['80'] };

/* --- The two columns --- */

export const processBodySx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
  gap: '12px',
  alignItems: 'stretch',
  // Stacked: each panel gets most of a screen and the body scrolls them.
  '@media (max-width: 1120px)': {
    gridTemplateColumns: 'minmax(0, 1fr)',
    overflowY: 'auto',
    '& > *': { minHeight: '70vh' },
  },
};

/** The form is one panel: fields scroll inside it, actions fixed on its foot. */
export const patFormSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  border: hairline,
  borderRadius: '8px',
  backgroundColor: palette.common.white,
  overflow: 'hidden',
};

export const patFieldsSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
  minHeight: 0,
  overflowY: 'auto',
  ...thinScroll,
  p: '10px',
  // The scroller is a fixed height; cards must overflow it, not shrink to fit.
  // Fields keep the shared components' own 40px size — as every other screen.
  '& > *': { flexShrink: 0 },
};

export const patFootSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: '8px',
  p: '10px',
  borderTop: hairline,
  backgroundColor: palette.common.white,
};

/** "Already converted" beside the disabled Continue — pushes the buttons right. */
export const doneNoteSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  mr: 'auto',
  fontSize: 12,
  color: palette.secondary['80'],
};

/* --- Sections and groups inside the form --- */

export const sectionSx: SxProps<Theme> = {
  border: hairline,
  borderRadius: '8px',
  overflow: 'hidden',
};

export const sectionTitleSx: SxProps<Theme> = {
  m: 0,
  p: '8px 10px',
  backgroundColor: palette.primary['00'],
  fontSize: 14,
  fontWeight: 600,
  color: palette.secondary['100'],
};

export const sectionBodySx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
  p: '10px',
  '& .ref-group + .ref-group': { pt: '10px', borderTop: hairline },
};

export const groupSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
};

export const groupTitleSx: SxProps<Theme> = {
  m: 0,
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: palette.secondary['70'],
};

/** A group's title with its action (Update) at the right. */
export const groupHeadRowSx: SxProps<Theme> = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 };

export const gridSx = (cols: 2 | 3 | 4): SxProps<Theme> => ({
  display: 'grid',
  gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
  gap: '10px',
  '@media (max-width: 1440px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
  '@media (max-width: 1120px)': { gridTemplateColumns: 'minmax(0, 1fr)' },
});

/** The low-confidence hint rides on the label row, so it never takes the message slot. */
export const fieldLabelRowSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  gap: '6px',
  '& > :first-of-type': { minWidth: 0 },
};

/** Under a field the fax could not fill: what it said instead. */
export const fieldHintSx: SxProps<Theme> = { mt: 0.5, fontSize: 12, color: palette.text.secondary };

/** The payer match, said once above the policy fields: green when the payer list has it, amber when it is "Other". */
export const matchNoteSx = (match: 'payerId' | 'name' | 'none'): SxProps<Theme> => {
  const tone = match === 'payerId'
    ? { bg: palette.positive['01'], border: palette.positive['05'], text: palette.positive['70'] }
    : match === 'name'
      ? { bg: palette.informative['01'], border: palette.informative['30'], text: palette.informative['70'] }
      : { bg: palette.warning['01'], border: palette.warning['02'], text: palette.warning['70'] };
  return {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 1,
    px: 1.5,
    py: 1,
    mb: 1.5,
    borderRadius: '8px',
    border: `1px solid ${tone.border}`,
    backgroundColor: tone.bg,
    color: tone.text,
    '& .material-symbols-outlined, & .material-symbols-rounded': { mt: '1px', flex: 'none' },
  };
};

export const confidenceSx: SxProps<Theme> = {
  flex: 'none',
  mb: 1,
  fontSize: 11,
  color: palette.warning['70'],
  whiteSpace: 'nowrap',
};

/**
 * One form cell with a fixed slot for its error under the control: the shared
 * inputs render a message only when there is one, so without the slot every
 * validation grows its row and shoves the form around. The message is laid
 * into the reserved space instead — CustomSelect's and DatePickerField's sit
 * directly under the cell (or the `.field-row`'s control), CustomInput's
 * inside its own root box.
 */
const MESSAGE = {
  position: 'absolute',
  left: 0,
  right: 0,
  bottom: 0,
  m: 0,
  lineHeight: '16px',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
} as const;

export const fieldCellSx = (low = false): SxProps<Theme> => ({
  position: 'relative',
  minWidth: 0,
  pb: '18px',
  '& > .MuiTypography-root, & > .MuiBox-root:not(:first-of-type) > .MuiTypography-root': MESSAGE,
  '& .field-row > *': { position: 'static' },
  '& .field-row > * > .MuiTypography-root': MESSAGE,
  // A field the OCR was unsure about is worth a second look, and says so.
  ...(low ? { '& .MuiBox-root:has(input)': { borderColor: palette.warning['70'] } } : {}),
});

/** DOB carries the age it implies beside it — read out, never keyed in. */
export const dobRowSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: '6px',
  '& > :first-of-type': { flex: 1, minWidth: 0 },
};

export const ageChipSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  height: 40,
  px: '8px',
  border: hairline,
  borderRadius: '4px',
  backgroundColor: palette.neutral['05'],
  fontSize: 12,
  color: palette.secondary['80'],
  whiteSpace: 'nowrap',
};

/* --- The document preview beside the form --- */

export const patDocSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  border: hairline,
  borderRadius: '8px',
  backgroundColor: palette.common.white,
  overflow: 'hidden',
};

export const patDocBarSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  p: '8px',
  borderBottom: hairline,
};

export const patDocTextSx: SxProps<Theme> = {
  flex: 1,
  m: 0,
  minHeight: 0,
  overflow: 'auto',
  ...thinScroll,
  p: '12px',
  fontFamily: 'inherit',
  fontVariantNumeric: 'tabular-nums',
  fontSize: 11,
  lineHeight: 1.5,
  whiteSpace: 'pre-wrap',
  color: palette.secondary['100'],
};
