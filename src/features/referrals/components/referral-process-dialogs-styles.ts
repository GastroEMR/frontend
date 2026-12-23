import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

const hairline = `1px solid ${palette.neutral['10']}`;

export const dialogBodySx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
};

export const ledeSx: SxProps<Theme> = { fontSize: 12, color: palette.secondary['80'] };

/** A selectable row: the whole card is the control, the lit one is chosen. */
export const pickRowSx = (on: boolean): SxProps<Theme> => ({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  p: '8px 10px',
  border: `1px solid ${on ? palette.primary.main : palette.neutral['10']}`,
  borderRadius: '4px',
  backgroundColor: on ? palette.primary['00'] : 'transparent',
  cursor: 'pointer',
  '&:hover': on ? undefined : { borderColor: palette.primary.main },
});

export const pickListSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
};

export const matchNameSx: SxProps<Theme> = {
  display: 'block',
  fontSize: 12,
  fontWeight: 500,
  color: palette.secondary['100'],
};

export const matchSubSx: SxProps<Theme> = { fontSize: 11, color: palette.secondary['70'] };

export const classifyLabelSx: SxProps<Theme> = {
  flex: 1,
  fontSize: 12,
  color: palette.secondary['100'],
};

/** The "Patient details" recap card in the new-patient dialog. */
export const newPatCardSx: SxProps<Theme> = {
  p: '10px',
  border: hairline,
  borderRadius: '4px',
  backgroundColor: palette.neutral['05'],
  '& h3': { m: '0 0 8px', fontSize: 12, fontWeight: 600, color: palette.secondary['100'] },
};

export const newPatFactsSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
  gap: '8px',
  m: 0,
  '& dt': {
    fontSize: 11,
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    color: palette.secondary['70'],
    fontWeight: 600,
  },
  '& dd': { m: '4px 0 0', fontSize: 12, color: palette.secondary['100'] },
};

/** One tight group at the right-hand end — the reference's action row. */
export const actionsSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  flexWrap: 'nowrap',
  gap: '8px',
  pt: '4px',
};

