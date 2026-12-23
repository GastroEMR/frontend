import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../../theme/palette';

/**
 * The one field grid every section card uses: as many ~11rem columns as the
 * width holds (the reference runs about eight across on a desktop), collapsing
 * naturally on smaller screens. A wide field spans the row with `wideSx`.
 */
export const formGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fill, minmax(13rem, 1fr))' },
  columnGap: 1.5,
  rowGap: 1.75,
};

export const wideSx: SxProps<Theme> = {
  gridColumn: '1 / -1',
};

/** A sub-heading inside a card ("Subscriber", "Insurance card"): a brand bar
 * and the word, the reference's `.ap__group`. */
export const groupHeadSx: SxProps<Theme> = {
  ...wideSx,
  mt: 0.5,
  mb: -1,
  pl: 1,
  borderLeft: `2px solid ${palette.primary.main}`,
  fontSize: 12,
  fontWeight: 600,
  color: palette.text.secondary,
};

/** Full-width band of checkboxes, laid side by side as the reference does. */
export const stackChecksSx: SxProps<Theme> = {
  ...wideSx,
  display: 'flex',
  flexDirection: 'row',
  flexWrap: 'wrap',
  alignItems: 'center',
  columnGap: 3,
  rowGap: 0.75,
};

/** DOB cell — the age readout pins to its top-right corner. */
export const dobCellSx: SxProps<Theme> = {
  position: 'relative',
  minWidth: 0,
};

export const ageSx: SxProps<Theme> = {
  position: 'absolute',
  top: 0,
  right: 0,
  fontSize: 11,
  fontWeight: 500,
  whiteSpace: 'nowrap',
  color: palette.text.secondary,
};

/**
 * A note under a field explaining why it is (or is not) being asked for.
 *
 * Only for a requirement that CHANGES with another answer — the e-mail that
 * stops being required under 18, and the guarantor's that starts. A hint under
 * a field whose rule never moves is noise on a form of sixty of them.
 */
export const fieldHintSx: SxProps<Theme> = {
  mt: 0.5,
  fontSize: 11,
  lineHeight: 1.4,
  color: palette.text.secondary,
};

/** The strip in the basics head naming the lead this record came from. */
export const leadStripSx: SxProps<Theme> = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 0.75,
  px: 1.25,
  py: 0.375,
  borderRadius: '999px',
  fontSize: 12,
  fontWeight: 500,
  whiteSpace: 'nowrap',
  color: palette.primary['80'],
  backgroundColor: palette.primary['00'],
  border: `1px solid ${palette.primary['20']}`,
  '& .MuiSvgIcon-root': { fontSize: 14 },
};

/** The policy blocks, one under the other. */
export const policiesSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 3,
};

/** "Policy N" beside its Remove button. */
export const policyHeadSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1,
  mb: 1.5,
  '& > p': { mt: 0, mb: 0 },
};

/** The two card-image drop zones, side by side at their own card width. */
export const uploadsRowSx: SxProps<Theme> = {
  ...wideSx,
  display: 'flex',
  flexWrap: 'wrap',
  gap: 2,
};

/** Puts a list table's empty text at the muted size the reference uses. */
export const listEmptySx: SxProps<Theme> = {
  fontSize: 14,
  color: palette.text.secondary,
};

/* --- "Patient Created Successfully" dialog ------------------------------- */

export const createdBodySx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 1.5,
  pt: 1,
};

export const createdCheckSx: SxProps<Theme> = {
  fontSize: 48,
  color: palette.positive['70'],
};

export const createdLineSx: SxProps<Theme> = {
  m: 0,
  fontSize: 14,
  lineHeight: 1.5,
  textAlign: 'center',
  color: palette.text.primary,
};

export const createdMrnSx: SxProps<Theme> = {
  px: 1.5,
  py: 0.5,
  borderRadius: '6px',
  fontSize: 13,
  fontWeight: 600,
  color: palette.text.primary,
  backgroundColor: palette.neutral['05'],
};

export const createdActionsSx: SxProps<Theme> = {
  alignSelf: 'stretch',
  display: 'flex',
  justifyContent: 'flex-end',
  gap: 1,
  pt: 1,
};

