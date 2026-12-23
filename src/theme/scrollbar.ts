import { palette } from './palette';

/** The app's thin scrollbar — shared by the data table and the calendar grid. */
export const thinScrollbarSx = {
  scrollbarWidth: 'thin',
  scrollbarColor: `${palette.neutral['20']} transparent`,
  '&::-webkit-scrollbar': { width: '8px', height: '8px' },
  '&::-webkit-scrollbar-thumb': {
    backgroundColor: palette.neutral['20'],
    borderRadius: '8px',
  },
  '&::-webkit-scrollbar-thumb:hover': { backgroundColor: palette.neutral['30'] },
  '&::-webkit-scrollbar-track': { backgroundColor: 'transparent' },
} as const;

/** No scrollbar at all — for a pane that scrolls inside a card, where the
 *  gutter is the only thing that says the card has an edge twice. The content
 *  still scrolls by wheel, drag and keyboard. */
export const hiddenScrollbarSx = {
  scrollbarWidth: 'none',
  msOverflowStyle: 'none',
  '&::-webkit-scrollbar': { display: 'none' },
} as const;
