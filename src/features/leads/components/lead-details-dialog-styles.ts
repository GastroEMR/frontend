import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';
import type { SxObject } from '../../../theme/sx';

/** Phones: a 16px gutter instead of the dialog's 32px, so the card gets the width back. */
export const detailsDialogSx: SxObject = {
  '& .MuiDialog-paper': {
    m: { xs: 2, sm: 4 },
    maxWidth: { xs: 'calc(100% - 32px)', sm: 'calc(100% - 64px)' },
    maxHeight: { xs: 'calc(100% - 32px)', sm: 'calc(100% - 64px)' },
  },
  '& .MuiDialogActions-root': { px: { xs: 2, sm: 3 } },
};

export const detailsBodySx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  pt: 0.5,
  minWidth: 0,
};

/** Avatar, name over the submitted line, status pill on the far edge. */
export const identityRowSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 1.5,
  '& > :first-of-type': { flexShrink: 0 }, // the avatar never squeezes
};

export const identityNameSx: SxProps<Theme> = {
  fontSize: 17,
  fontWeight: 700,
  lineHeight: 1.3,
  color: palette.text.primary,
};

export const identitySubSx: SxProps<Theme> = {
  fontSize: 13,
  color: palette.text.secondary,
};

/** The submission left required fields blank — said before the decision. */
export const warningAlertSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 1,
  p: 1.25,
  borderRadius: '8px',
  backgroundColor: palette.warning['01'],
  border: `1px solid ${palette.warning['02']}`,
  color: palette.warning['70'],
  fontSize: 13,
  lineHeight: 1.5,
};

export const sectionTitleSx: SxProps<Theme> = {
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: palette.text.secondary,
  mb: 1,
};

/** The bordered surface every fact group sits on. */
const cardBase = {
  p: 1.5,
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: '8px',
} as const;

/** Phone and Email, one card each, side by side. */
export const contactGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
  gap: 1.5,
};

export const contactCardSx: SxProps<Theme> = {
  ...cardBase,
  display: 'flex',
  alignItems: 'flex-start',
  gap: 1.25,
  minWidth: 0,
};

export const contactIconSx: SxProps<Theme> = {
  fontSize: 18,
  mt: 0.375,
  color: palette.text.secondary,
  flexShrink: 0,
};

/** A card of facts: label over value, two to a row. */
export const factCardSx: SxProps<Theme> = {
  ...cardBase,
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
  rowGap: 2,
  columnGap: 2,
};

export const factLabelSx: SxProps<Theme> = {
  fontSize: 13,
  color: palette.text.secondary,
  mb: 0.25,
};

export const factValueSx: SxProps<Theme> = {
  fontSize: 14,
  fontWeight: 600,
  color: palette.text.primary,
  overflowWrap: 'anywhere',
};

/** The quiet half of a value, e.g. "(41 yrs)" after the birth date. */
export const factSubSx: SxProps<Theme> = {
  fontWeight: 400,
  color: palette.text.secondary,
};

export const factMutedSx: SxProps<Theme> = {
  fontSize: 14,
  fontStyle: 'italic',
  fontWeight: 400,
  color: palette.neutral['40'],
};

/** Green banner under the identity row: the lead's outcome, said first. */
export const convertedAlertSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 1,
  p: 1.5,
  borderRadius: '8px',
  backgroundColor: palette.positive['01'],
  border: `1px solid ${palette.positive['05']}`,
  color: palette.positive['70'],
};

export const convertedTitleSx: SxProps<Theme> = {
  fontSize: 14,
  fontWeight: 600,
  lineHeight: 1.4,
  color: palette.positive['70'],
};

export const convertedSubSx: SxProps<Theme> = {
  fontSize: 13,
  lineHeight: 1.5,
  color: palette.positive['70'],
};
