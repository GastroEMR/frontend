import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../../theme/palette';

/** Avatar beside the name link. */
export const nameCellSx: SxProps<Theme> = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 0.75,
  minWidth: 0,
};

export const nameSx: SxProps<Theme> = {
  fontSize: 14,
  fontWeight: 500,
  color: palette.primary['80'],
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

export const mutedSx: SxProps<Theme> = {
  color: palette.text.secondary,
};

export const filterFieldSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  gap: 1,
  mt: 0.5,
};
