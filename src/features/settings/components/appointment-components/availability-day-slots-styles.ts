/**
 * The two grids the Day Slots screen is built from.
 *
 * Split in two rather than one flat five-column grid: the day name belongs to
 * the *day*, and the times belong to each *block* within it. Nesting them means
 * a day with three blocks is one row of the outer grid, so the name stays put
 * beside them instead of being repeated or leaving three empty cells.
 *
 * Defined in a `.ts` so the column headings and the rows cannot drift apart —
 * and because a non-component export from a `.tsx` breaks fast refresh.
 */

/** Outer: the day column, then everything belonging to that day. */
export const DAY_GRID = {
  display: { xs: 'block', md: 'grid' },
  gridTemplateColumns: { md: '170px minmax(0, 1fr)' },
  columnGap: 2,
  alignItems: 'start',
} as const;

/**
 * Inner: one block of bookable time.
 *
 * The time columns hold `hh:mm aa` at 14px beside the clock icon.
 *
 * 165px, arrived at the hard way. Two things had already bought width back from
 * the 180px this field first needed — 14px text, and dropping the clear button,
 * an end adornment reserving ~40px whether or not it was visible. But the clock
 * adornment plus the section container's own padding costs more than the ~52px
 * they appear to: at 140px the field still cut the meridiem to "11:00 AI".
 *
 * So this is sized with real headroom rather than to the millimetre. A column
 * that is 20px wider than it strictly needs to be costs nothing; one that is 5px
 * short silently corrupts every time on the screen.
 *
 * Location and Appointment Type are capped rather than given `1fr` so they stop
 * growing on a wide monitor instead of stranding the row's buttons a
 * screen-width from the field they act on.
 */
export const SLOT_GRID = {
  display: 'grid',
  gridTemplateColumns: {
    xs: '1fr',
    sm: 'repeat(2, minmax(0, 1fr))',
    md: '165px 165px minmax(160px, 260px) minmax(160px, 260px) 96px',
  },
  columnGap: 1.25,
  rowGap: 1.25,
  alignItems: 'start',
} as const;

/** The text size the time and location fields render at inside the grid. */
export const FIELD_FONT_SIZE = '14px';

/** Field captions, shown only where the column headings are not. */
export const FIELD_CAPTION_SX = {
  display: { xs: 'block', md: 'none' },
  mb: 0.5,
  fontSize: 12,
  fontWeight: 500,
} as const;
