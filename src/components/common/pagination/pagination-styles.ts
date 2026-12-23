import type { SxProps, Theme } from "@mui/material/styles";
import theme from '../../../theme';
import { palette } from '../../../theme/palette';

/*
 * Too narrow for count | rows-per-page | page buttons on one row (~730px at the
 * widest: 9 page buttons + a long count). Measured on the paginator's own box,
 * not the viewport: a phone on its side is a desktop-wide viewport, yet a card
 * on it still wrapped the row raggedly — count alone, controls under it.
 */
const NARROW = '@container (max-width: 759px)';

// Outer box: the query container the layout below is measured against.
export const paginatorQueryStyles: SxProps<Theme> = {
  width: "100%",
  containerType: "inline-size",
};

// Main container for the pagination component
export const paginatorContainerStyles: SxProps<Theme> = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  flexWrap: "wrap",
  width: "100%",
  padding: "10px 16px",
  borderRadius: "0px 0px 10px 10px",
  backgroundColor: theme.palette.common.white,
  gap: "16px",
  // One row at every size (count left, controls right); it only wraps when a
  // phone truly runs out of room.
  [theme.breakpoints.down('md')]: {
    gap: "8px 12px",
    padding: "8px 12px",
  },
  // Narrow: a fixed two-column grid, so a longer count ("1-10 of 22 Rows") can't
  // wrap rows-per-page onto a line of its own; the page buttons span below.
  [NARROW]: {
    display: "grid",
    gridTemplateColumns: "1fr auto",
  },
};

// Container for pagination controls (rows per page + pagination)
export const paginationControlsStyles: SxProps<Theme> = {
  display: "flex",
  alignItems: "center",
  gap: "16px",
  flexWrap: "wrap",
  justifyContent: "flex-end",
  marginLeft: "auto",
  [theme.breakpoints.down('md')]: {
    gap: "8px 12px",
  },
  // Narrow: this wrapper steps aside so its children join the container's rows:
  // count | rows-per-page on top, the page buttons centred on a row of their own.
  [NARROW]: {
    display: "contents",
  },
};

// Rows per page container
export const rowsPerPageContainerStyles: SxProps<Theme> = {
  display: "flex",
  alignItems: "center",
  gap: "4px",
  padding: "0px 4px",
  minWidth: "135px",
  width: "auto",
  backgroundColor: theme.palette.common.white,
  borderRadius: "2px",
  flexShrink: 0,
  // Responsive design for small screens
  [theme.breakpoints.down('sm')]: {
    minWidth: "120px",
    gap: "2px",
  },
};

/*
 * Pagination main container.
 *
 * The controls used to be welded into one bordered strip with hairline dividers
 * between every cell, which made the page numbers read as a segmented control
 * rather than as buttons. They are separate, gapped controls now — each one
 * carries its own shape, so the current page can be a filled pill instead of a
 * faintly tinted cell.
 */
export const paginationMainStyles: SxProps<Theme> = {
  display: "inline-flex",
  backgroundColor: "transparent",
  "& .MuiPagination-ul": {
    gap: "6px",
    margin: 0,
    padding: 0,
    display: "flex",
    alignItems: "center",
    "& li": {
      margin: 0,
      padding: 0,
    },
  },
  [NARROW]: {
    display: "flex",
    gridColumn: "1 / -1",
    width: "100%",
    justifyContent: "center",
    "& .MuiPagination-ul": {
      gap: "4px",
    },
  },
};

// Individual pagination item styles
export const paginationItemStyles: SxProps<Theme> = {
  width: "34px",
  height: "34px",
  minWidth: "34px",
  borderRadius: "8px",
  border: "none",
  margin: 0,
  padding: 0,
  fontFamily: '"Inter", sans-serif',
  fontSize: "14px !important",
  lineHeight: 1,
  letterSpacing: 0,
  transition: "background-color 150ms ease, color 150ms ease",
  // Filled brand pill: the old pale-green tint behind dark text barely
  // registered as "you are here" next to the untinted cells beside it.
  "&.Mui-selected": {
    backgroundColor: palette.primary.main,
    color: palette.primary.contrastText,
    fontWeight: 600,
    "&:hover": {
      backgroundColor: palette.primary['60'],
    },
  },
  "&:not(.Mui-selected)": {
    backgroundColor: "transparent",
    color: palette.neutral['70'],
    fontWeight: 500,
    "&:hover": {
      backgroundColor: palette.neutral['05'],
      color: palette.primary['80'],
    },
  },
  // The overflow ellipsis is a label, not a button — drop the hover affordance.
  "&.MuiPaginationItem-ellipsis": {
    color: palette.neutral['50'],
    "&:hover": { backgroundColor: "transparent" },
  },
  [theme.breakpoints.down('sm')]: {
    width: "30px",
    height: "30px",
    minWidth: "30px",
    fontSize: "13px !important",
  },
};

/*
 * Navigation button styles (Previous/Next).
 *
 * These now carry a border of their own. Once the strip's outer frame was
 * removed, borderless chevrons floated with nothing marking them as buttons.
 */
export const navigationButtonStyles: SxProps<Theme> = {
  width: "34px",
  height: "34px",
  minWidth: "34px",
  borderRadius: "8px",
  border: `1px solid ${palette.neutral['10']}`,
  margin: 0,
  padding: 0,
  backgroundColor: theme.palette.common.white,
  transition: "background-color 150ms ease, border-color 150ms ease",
  "&.Mui-disabled": {
    // `pointerEvents: auto` keeps the not-allowed cursor reachable, so the
    // disabled state is discoverable rather than just unresponsive.
    opacity: 1,
    cursor: "not-allowed",
    pointerEvents: "auto",
    backgroundColor: palette.neutral['05'],
    borderColor: palette.neutral['10'],
    "& svg": {
      fill: palette.neutral['30'],
    },
  },
  "&:not(.Mui-disabled)": {
    "&:hover": {
      backgroundColor: palette.primary['00'],
      borderColor: palette.primary['20'],
    },
    "& svg": {
      fill: palette.neutral['70'],
    },
  },
  [theme.breakpoints.down('sm')]: {
    width: "30px",
    height: "30px",
    minWidth: "30px",
    "& svg": {
      width: "16px",
      height: "16px",
    },
  },
};

/*
 * Rows per page select.
 *
 * Boxed rather than bare text: as a borderless number it read as part of the
 * label beside it, giving no hint that the value could be changed.
 */
export const recordsSelectStyles: SxProps<Theme> = {
  height: "34px",
  border: `1px solid ${palette.neutral['10']}`,
  borderRadius: "8px",
  backgroundColor: theme.palette.common.white,
  transition: "border-color 150ms ease",
  "&:hover": { borderColor: palette.primary['20'] },
  "&.Mui-focused": { borderColor: palette.primary.main },
  "& .MuiSelect-select": {
    padding: "0 28px 0 10px !important",
    display: "flex",
    alignItems: "center",
    height: "100% !important",
    minHeight: "unset !important",
    border: "none",
    fontSize: "14px !important",
    fontFamily: '"Inter", sans-serif',
    fontWeight: 500,
    lineHeight: 1,
    color: palette.neutral['80'],
  },
  "& .MuiOutlinedInput-notchedOutline": {
    border: "none",
  },
  "&:hover .MuiOutlinedInput-notchedOutline": {
    border: "none",
  },
  "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
    border: "none",
  },
  "& .MuiSelect-icon": {
    color: palette.neutral['60'],
    right: "6px",
    top: "calc(50% - 12px)",
  },
};

// Rows per page label styles
export const rowsPerPageLabelStyles: SxProps<Theme> = {
  fontSize: "14px !important",
  fontFamily: '"Inter", sans-serif',
  fontWeight: 400,
  lineHeight: "1.4 !important",
  color: palette.neutral['80'],
  whiteSpace: "nowrap",
  flexShrink: 0,
};

// Entries text styles (Showing X to Y of Z entries)
export const entriesTextStyles: SxProps<Theme> = {
  fontSize: "14px !important",
  fontFamily: '"Inter", sans-serif',
  fontWeight: 400,
  lineHeight: "1.4 !important",
  color: palette.neutral['80'],
  whiteSpace: "nowrap",
};
