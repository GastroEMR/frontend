import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

export const pageSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
  minHeight: 0,
  backgroundColor: palette.background.page,
};

/** The head says where you are, and nothing else: back, then the title. */
export const headSx: SxProps<Theme> = {
  flexShrink: 0,
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  px: { xs: 1, sm: 2 },
  pt: { xs: 1, sm: 2 },
  pb: 1,
};

export const titleSx: SxProps<Theme> = {
  fontSize: 18,
  fontWeight: 600,
  color: palette.text.primary,
};

/** One column of section cards, scrolling in one pass. */
export const scrollRegionSx: SxProps<Theme> = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  px: { xs: 1, sm: 2 },
  pb: 2,
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  // Flex children shrink to fit by default, which compressed every card to a
  // slice of itself instead of letting the column scroll. Cards keep their
  // natural height; the region scrolls.
  '& > *': { flexShrink: 0 },
};

/** Sticky action footer: the one place saving happens. */
export const footSx: SxProps<Theme> = {
  flexShrink: 0,
  display: 'flex',
  alignItems: 'center',
  // Phones: the note takes its own row, the buttons sit under it.
  flexWrap: 'wrap',
  gap: { xs: 1, sm: 1.5 },
  px: { xs: 1, sm: 2 },
  py: 1.25,
  borderTop: `1px solid ${palette.neutral['10']}`,
  backgroundColor: palette.background.default,
  // CustomButton is <div><button/></div>: on phones the wrappers share the row equally and the button fills its wrapper.
  '& > div': { flex: { xs: '1 1 0', sm: '0 0 auto' }, display: 'flex' },
  '& button': { width: { xs: '100%', sm: 'auto' } },
};

export const footNoteSx: SxProps<Theme> = {
  flex: { xs: '1 0 100%', sm: 1 },
  whiteSpace: 'nowrap',
  fontSize: 13,
  color: palette.text.secondary,
};

/** The lead (or its draft) failed to load: say so, offer a retry. */
export const loadErrorSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 1.5,
  pt: 8,
  fontSize: 14,
  color: palette.text.secondary,
};
