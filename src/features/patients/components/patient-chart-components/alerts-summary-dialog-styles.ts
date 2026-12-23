import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../../theme/palette';
import { thinScrollbarSx } from '../../../../theme/scrollbar';
import type { AlertPriority } from '../../constants/patient-chart-constants';

const RAIL: Record<AlertPriority, string> = {
  High: palette.negative.main,
  Medium: palette.warning['70'],
  Low: palette.informative['70'],
};

export const summaryBodySx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 1,
  pt: 2,
  pb: 0.5,
};

export const ledeSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.75,
  fontSize: 14,
  color: palette.text.primary,
  mb: 0.5,
};

export const priorityIconSx = (priority: AlertPriority): SxProps<Theme> => ({
  fontSize: 16,
  color: RAIL[priority],
  flexShrink: 0,
});

export const alertCardSx = (priority: AlertPriority): SxProps<Theme> => ({
  border: `1px solid ${palette.stroke['02']}`,
  borderLeft: `4px solid ${RAIL[priority]}`,
  borderRadius: '8px',
  px: 1.5,
  py: 1.25,
  mb: 1,
  '&:last-of-type': { mb: 0 },
});

/** An allergy or active problem: a clinical fact, so the High rail. */
export const clinicalCardSx: SxProps<Theme> = alertCardSx('High');

export const sectionTitleSx: SxProps<Theme> = {
  fontSize: 12,
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: palette.text.secondary,
  mt: 1,
  mb: 0.75,
  '&:first-of-type': { mt: 0 },
};

export const alertHeadSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.75,
  mb: 0.75,
};

/** Where the alert shows, pushed to the head's right edge. */
export const alertWhereSx: SxProps<Theme> = {
  ml: 'auto',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 0.5,
  fontSize: 12,
  color: palette.text.secondary,
};

/** Two lines, then an ellipsis: the digest is a heads-up, "Review in chart" has the whole note. */
export const alertBodySx: SxProps<Theme> = {
  fontSize: 14,
  fontWeight: 500,
  lineHeight: 1.45,
  color: palette.text.primary,
  overflowWrap: 'anywhere',
  mb: 0.5,
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
};

export const alertMetaSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 0.5,
  fontSize: 12,
  color: palette.text.secondary,
};

/** Only the list scrolls; the lede above and the footer below stay put. */
export const alertListSx: SxProps<Theme> = {
  maxHeight: 'min(26rem, calc(100vh - 16rem))',
  overflowY: 'auto',
  pr: 0.5,
  ...thinScrollbarSx,
};

export const footerSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1,
  pt: 1.5,
  mt: 0.5,
  borderTop: `1px solid ${palette.stroke['02']}`,
};
