import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';
import type { Point } from '../hooks/use-fax-markup';

const INK = palette.negative['70'];

export const markToolsSx: SxProps<Theme> = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', mt: '8px' };

/** The page with its marks over it. While a tool is picked the whole page takes the click. */
export const sheetSx = (marking: boolean): SxProps<Theme> => ({
  position: 'relative',
  mt: '8px',
  cursor: marking ? 'crosshair' : 'default',
  outline: marking ? `2px solid ${palette.primary.main}` : 'none',
  outlineOffset: '2px',
  '&:focus-visible': { outlineWidth: '3px' },
});

export const arrowLayerSx: SxProps<Theme> = { position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' };

const at = ({ x, y }: Point): SxProps<Theme> => ({ position: 'absolute', left: `${x}%`, top: `${y}%`, transform: 'translate(-50%, -50%)', pointerEvents: 'none' });

/** A note's number on the page. */
export const pinSx = (point: Point): SxProps<Theme> => ({
  ...at(point),
  display: 'grid',
  placeItems: 'center',
  width: 22,
  height: 22,
  borderRadius: '50%',
  backgroundColor: INK,
  color: palette.common.white,
  fontFamily: 'inherit',
  fontSize: 12,
  fontWeight: 700,
});

/** The spot just clicked, before its note is written or its arrow finished. */
export const pointSx = (point: Point): SxProps<Theme> => ({ ...at(point), width: 12, height: 12, borderRadius: '50%', border: `2px solid ${INK}`, backgroundColor: palette.common.white });

/** Where the keyboard will place the next mark. */
export const keyMarkSx = (point: Point): SxProps<Theme> => ({ ...at(point), width: 18, height: 18, borderRadius: '50%', border: `2px dashed ${palette.primary.main}` });

export const markListSx: SxProps<Theme> = {
  m: '10px 0 0',
  p: 0,
  listStyle: 'none',
  display: 'grid',
  gap: '2px',
  fontSize: 13,
  color: palette.neutral['80'],
  '& li': { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' },
};
