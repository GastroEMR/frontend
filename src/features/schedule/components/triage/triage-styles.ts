import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../../theme/palette';
import type { PainTone } from '../../constants/triage';

/** Who is in front of the nurse: the strip the drawer opens on. */
export const patientStripSx: SxProps<Theme> = {
  display: 'flex', alignItems: 'center', gap: 1.5,
  pb: 2, mb: 2.5, borderBottom: `1px solid ${palette.neutral['10']}`,
};

export const bookingLineSx: SxProps<Theme> = { fontSize: 12, color: palette.text.secondary };

export const sectionSx: SxProps<Theme> = { mt: 3, '&:first-of-type': { mt: 0 } };

export const sectionHeadSx: SxProps<Theme> = { display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 };

export const sectionTitleSx: SxProps<Theme> = { fontSize: 15, fontWeight: 600, color: palette.text.primary };

/** The round mark beside a heading: the step's number until it is answered, a
 *  tick once it is. */
export const markSx = (done: boolean): SxProps<Theme> => ({
  flex: 'none', width: 22, height: 24, borderRadius: '50%',
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  fontSize: 12, fontWeight: 600,
  ...(done
    ? { backgroundColor: palette.positive['01'], color: palette.positive['70'] }
    : { backgroundColor: palette.neutral['05'], color: palette.text.secondary, border: `1px solid ${palette.neutral['10']}` }),
});

/** Unpressed, every step already wears its band's tint, so the ramp answers
 *  "where does moderate start" before anything is chosen. */
const PAIN_TONE: Record<PainTone, { bg: string; fg: string; solid: string }> = {
  none: { bg: palette.positive['01'], fg: palette.positive['70'], solid: palette.positive.main },
  mild: { bg: palette.positive['01'], fg: palette.positive['70'], solid: palette.positive.main },
  moderate: { bg: palette.warning['01'], fg: palette.warning['70'], solid: palette.warning['50'] },
  severe: { bg: palette.negative['01'], fg: palette.negative['70'], solid: palette.negative.main },
};

export const painToneColor = (tone: PainTone) => PAIN_TONE[tone];

/** Eleven equal columns rather than a flex row — 1 and 10 are not the same
 *  number of characters, and an uneven ramp stops reading as one scale. */
export const painScaleSx: SxProps<Theme> = {
  display: 'grid', gridTemplateColumns: 'repeat(11, minmax(0, 1fr))', gap: 0.5, maxWidth: '30rem',
};

export const painStepSx = (tone: PainTone, selected: boolean): SxProps<Theme> => ({
  minHeight: 36, minWidth: 0, p: 0, borderRadius: '6px',
  border: '1px solid transparent', fontSize: 12, fontWeight: 500,
  backgroundColor: selected ? PAIN_TONE[tone].solid : PAIN_TONE[tone].bg,
  color: selected ? palette.solid.white : PAIN_TONE[tone].fg,
  transform: selected ? 'scale(1.06)' : 'none',
  '&:hover': {
    backgroundColor: selected ? PAIN_TONE[tone].solid : PAIN_TONE[tone].bg,
    borderColor: selected ? 'transparent' : palette.neutral['30'],
  },
});

export const painAnchorsSx: SxProps<Theme> = {
  display: 'flex', justifyContent: 'space-between', maxWidth: '30rem',
  fontSize: 12, color: palette.text.disabled, mt: 0.5,
};

export const painReadoutSx: SxProps<Theme> = { mt: 1, fontSize: 12, color: palette.text.secondary };

/** A summary the drawer prints while its window is shut. */
export const summaryWrapSx: SxProps<Theme> = {
  border: `1px solid ${palette.neutral['10']}`, borderRadius: '10px', overflowX: 'auto',
};

export const summaryTableSx: SxProps<Theme> = {
  borderCollapse: 'collapse', width: '100%', minWidth: 0,
  '& th, & td': { textAlign: 'left', padding: '8px 12px', fontSize: 13, whiteSpace: 'nowrap' },
  '& thead th': { fontWeight: 500, color: palette.text.secondary, borderBottom: `1px solid ${palette.neutral['10']}` },
  '& tbody td, & tbody th': { color: palette.text.primary, fontWeight: 500 },
};

export const summaryUnitSx: SxProps<Theme> = { display: 'block', fontSize: 11, color: palette.text.disabled, fontWeight: 400 };

/** The action bar in the drawer's fixed footer. */
export const drawerActionsSx: SxProps<Theme> = {
  py: 2,
  display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1.5,
  backgroundColor: palette.solid.white, borderTop: `1px solid ${palette.neutral['10']}`,
};

/** Check Vitals: two columns of labelled boxes, each with its unit inside. */
export const vitalGridSx: SxProps<Theme> = {
  display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: '10px',
};

/** CustomLabel's own colour (full ink, not the faded secondary), 4px above the box. */
export const vitalLabelStyle = { marginBottom: '4px' };

/** The unit rides inside the box, at its right edge — the reading and what it
 *  is measured in are one answer, not a caption and a field. */
export const vitalUnitSx: SxProps<Theme> = { fontSize: 12, color: palette.text.disabled, whiteSpace: 'nowrap' };

export const vitalAutoSx: SxProps<Theme> = {
  ml: 0.75, px: 0.75, py: '1px', borderRadius: '4px',
  fontSize: 11, backgroundColor: palette.neutral['05'], color: palette.text.secondary,
};

/** The medication mini-form: three fields and the Add button on one track. */
export const medFormSx: SxProps<Theme> = {
  display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr 1fr auto' }, gap: 1.5, alignItems: 'end',
};
