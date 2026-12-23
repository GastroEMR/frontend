import type { SxProps, Theme } from '@mui/material';
import { palette } from '../../../theme/palette';

/**
 * The portal shell's geometry and surfaces.
 *
 * THE BREAKPOINTS ARE THE DESIGN'S, and the reasoning with them: the portal is
 * a consumer surface, so unlike the EHR it cannot assume a 1440px clinical
 * workstation. Someone reads their results on a phone in a waiting room.
 *
 *   >= lg (1200)   full sidebar, 256px, labels showing
 *   sm - lg        COLLAPSED to an icon rail — the design's own middle state
 *                  ("below 60rem the sidebar collapses to an icon rail"). A
 *                  laptop at 1024 gets its content width back without losing
 *                  the nav entirely.
 *   <  sm (600)    the rail is no use on a phone, so the column leaves the flow
 *                  and becomes an overlay drawer behind the top bar's menu
 *                  button — at full width, labels and all, because there is
 *                  room for them once it is floating over the content.
 */

export const TOPBAR_HEIGHT = 56;
export const SIDEBAR_WIDTH = 256;
/** The collapsed rail: icons only, wide enough for a 40px hit target plus air. */
export const SIDEBAR_RAIL_WIDTH = 72;

/**
 * A FIXED-HEIGHT APP FRAME, not a page that grows.
 *
 * `index.css` sets `html, body { overflow: hidden }` — the window never
 * scrolls in this app, and every region owns its own overflow. So the shell
 * must be exactly one viewport tall: with `minHeight` the frame grew with its
 * content, `main` never got a definite height to scroll against, and the
 * overflow was silently CLIPPED by that global rule instead of scrolling.
 * Same model as the EHR's `AppLayout`.
 */
export const shellSx: SxProps<Theme> = {
  height: '100dvh',
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column',
  backgroundColor: palette.solid.white,
};

export const topBarSx: SxProps<Theme> = {
  height: TOPBAR_HEIGHT,
  flexShrink: 0,
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  px: { xs: 1.5, sm: 2 },
  backgroundColor: palette.portal.topBar,
  borderBottom: `1px solid ${palette.portal.topBarLine}`,
  // `relative` only so the z-index applies: it stacks above the sidebar
  // drawer, keeping the menu button that opened it clickable. Not `sticky` —
  // the frame does not scroll, so there is nothing for it to stick to.
  position: 'relative',
  zIndex: 40,
};

export const topBarLogoSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  // Height only, width auto: the mark's own ratio decides the rest, and a
  // fixed width would squash it the day the file is replaced.
  '& img': { height: 32, width: 'auto', display: 'block' },
};

export const topBarToolsSx: SxProps<Theme> = {
  ml: 'auto',
  display: 'flex',
  alignItems: 'center',
  gap: { xs: 0.5, sm: 1 },
};

export const iconButtonSx: SxProps<Theme> = {
  width: 36,
  height: 36,
  color: palette.neutral['70'],
  '&:hover': { backgroundColor: palette.secondary['20'] },
};

/**
 * The "whose record am I reading" control, left of the bell.
 *
 * A BUTTON THAT LOOKS LIKE A FIELD, not a MUI `Select`. It sits a few pixels
 * from the account avatar, which is already a button that opens a `Menu`, and
 * two adjacent popovers built two different ways read as two different systems.
 *
 * It only ever renders when there is a choice to make, so it never appears on
 * an ordinary adult patient's top bar.
 */
export const switcherSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: { xs: 0, sm: 0.75 },
  /*
   * BELOW `sm` IT IS A 36px SQUARE — the same button as the bell beside it,
   * carrying the icon and nothing else. That is arithmetic, not taste: at
   * 360px the bar spends 24px on padding, 36 on the menu button, 8 on a gap
   * and 158 on the logo (335×68 at height 32), leaving 134 for the whole tools
   * group. The bell and avatar take 78 of it. A name in here would overflow,
   * and `ml: auto` means what overflows is the logo.
   *
   * Nothing is lost by dropping it: the banner under the bar states whose
   * record is on screen in words, and the menu still lists every name.
   */
  width: { xs: 36, sm: 'auto' },
  height: { xs: 36, sm: 'auto' },
  maxWidth: { sm: 200 },
  px: { xs: 0, sm: 1.25 },
  py: { xs: 0, sm: 0.625 },
  borderRadius: 1,
  border: `1px solid ${palette.portal.topBarLine}`,
  backgroundColor: palette.solid.white,
  color: palette.text.primary,
  fontSize: 13,
  fontWeight: 600,
  lineHeight: 1.2,
  textTransform: 'none',
  cursor: 'pointer',
  '&:hover': { backgroundColor: palette.secondary['10'] },
};

/**
 * A name in the control or in a menu row. One line, ellipsed.
 *
 * Wrapping would change the row's height as you move between a short name and
 * a long one, and make the top bar itself twitch.
 */
export const switcherNameSx: SxProps<Theme> = {
  minWidth: 0,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  fontSize: 13,
  fontWeight: 600,
};

/**
 * The name in the TRIGGER only — hidden below `sm`, per the arithmetic above.
 *
 * Separate from `switcherNameSx` because the menu rows use that one, and they
 * must keep their names at every width: hiding the name in a list of names
 * would leave a phone user choosing between three blank rows.
 */
export const switcherTriggerNameSx: SxProps<Theme> = {
  ...(switcherNameSx as object),
  display: { xs: 'none', sm: 'block' },
};

/** The chevron. Gone with the name — an arrow alone says nothing. */
export const switcherChevronSx: SxProps<Theme> = {
  display: { xs: 'none', sm: 'flex' },
  alignItems: 'center',
};

/** The relationship under the name in the menu — "Child", "Spouse". */
export const switcherRowMetaSx: SxProps<Theme> = {
  fontSize: 12,
  color: palette.text.secondary,
};

/**
 * The standing reminder that you are NOT reading your own record.
 *
 * A control in the corner is easy to miss, and reading the wrong child's
 * medication list is a clinical-safety event rather than a UI annoyance. So
 * the fact gets said in full, in the content column, until it stops being
 * true — there is no dismiss.
 */
export const viewingBannerSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  px: { xs: 2, md: 2.5 },
  py: 1,
  flexShrink: 0,
  backgroundColor: palette.informative['05'],
  borderBottom: `1px solid ${palette.informative['30']}`,
  color: palette.informative['70'],
  fontSize: 13,
  fontWeight: 500,
};

/** The bell's unread marker: a dot, not a number — see the top bar. */
/** The unread count on the bell (KAN-1997: a number, so the patient sees how many are new). */
export const bellBadgeSx: SxProps<Theme> = {
  '& .MuiBadge-badge': {
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    px: 0.5,
    fontSize: 10,
    fontWeight: 600,
    color: palette.solid.white,
    backgroundColor: palette.negative['50'],
    border: `1.5px solid ${palette.portal.topBar}`,
  },
};

export const bellMarkAllSx: SxProps<Theme> = {
  ml: 'auto',
  p: 0,
  minWidth: 0,
  fontSize: 12,
  fontWeight: 500,
  textTransform: 'none',
  color: palette.primary.main,
  '&:hover': { backgroundColor: 'transparent', textDecoration: 'underline' },
};

/** The bell's menu. Capped at the viewport so a phone keeps a margin either side. */
export const bellMenuPaperSx: SxProps<Theme> = {
  width: 380,
  maxWidth: 'calc(100vw - 32px)',
  maxHeight: 420,
  mt: 1,
};

export const bellHeaderSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  px: 2,
  py: 1.25,
  fontSize: 14,
  fontWeight: 600,
  color: palette.text.primary,
  borderBottom: `1px solid ${palette.neutral['10']}`,
};

export const bellRowSx = (isUnread: boolean): SxProps<Theme> => ({
  display: 'block',
  cursor: 'pointer',
  px: 2,
  py: 1.25,
  whiteSpace: 'normal',
  borderBottom: `1px solid ${palette.neutral['10']}`,
  backgroundColor: isUnread ? palette.secondary['10'] : 'transparent',
  '&:last-of-type': { borderBottom: 'none' },
});

export const bellRowTitleSx = (isUnread: boolean): SxProps<Theme> => ({
  fontSize: 14,
  fontWeight: isUnread ? 600 : 500,
  color: palette.text.primary,
});

export const bellRowBodySx: SxProps<Theme> = {
  fontSize: 13,
  color: palette.text.secondary,
};

export const bellRowTimeSx: SxProps<Theme> = {
  mt: 0.5,
  fontSize: 12,
  color: palette.neutral['50'],
};

export const bellEmptySx: SxProps<Theme> = {
  px: 2,
  py: 3,
  textAlign: 'center',
  fontSize: 13,
  color: palette.text.secondary,
};

export const bodySx: SxProps<Theme> = {
  flex: 1,
  // `minHeight: 0` is what makes the whole thing scroll. A flex child will not
  // shrink below its content without it, so the row would grow past the frame
  // and both `overflowY: auto` below would never fire.
  minHeight: 0,
  display: 'flex',
};

export const sidebarSx = (isOpen: boolean): SxProps<Theme> => ({
  // Rail between `sm` and `lg`; full width above it, and full width again
  // inside the drawer below it.
  width: { xs: SIDEBAR_WIDTH, sm: SIDEBAR_RAIL_WIDTH, lg: SIDEBAR_WIDTH },
  flexShrink: 0,
  /*
   * A tinted ground, so the column reads as chrome rather than as more page.
   *
   * Set here rather than by editing `palette.ts`: the tint is this sidebar's
   * design decision, and the palette is the shared vocabulary every screen in
   * both products reads. `primary['20']` is already in that vocabulary, so the
   * sidebar picks a step off the ramp instead of the ramp growing a value for
   * one component.
   */
  backgroundColor: palette.portal.sidebar,
  borderRight: `1px solid ${palette.neutral['10']}`,
  overflowY: 'auto',
  py: 1.5,

  // Below `sm` it leaves the flow and slides over the content. `position:
  // fixed` under the top bar rather than a MUI Drawer: the nav is the same
  // markup at every width, so one element that moves beats two that must be
  // kept in step.
  position: { xs: 'fixed', sm: 'static' },
  top: { xs: `${TOPBAR_HEIGHT}px`, sm: 'auto' },
  bottom: { xs: 0, sm: 'auto' },
  left: 0,
  zIndex: 30,
  transform: { xs: isOpen ? 'translateX(0)' : 'translateX(-100%)', sm: 'none' },
  transition: 'transform 200ms ease',
  boxShadow: { xs: '0 8px 24px rgb(16 24 40 / 12%)', sm: 'none' },
});

/** Dims the content while the drawer is open, and closes it when tapped. */
export const scrimSx: SxProps<Theme> = {
  display: { xs: 'block', sm: 'none' },
  position: 'fixed',
  inset: `${TOPBAR_HEIGHT}px 0 0 0`,
  zIndex: 20,
  backgroundColor: 'rgba(16, 24, 40, 0.32)',
};

export const navItemSx = (isActive: boolean): SxProps<Theme> => ({
  display: 'flex',
  alignItems: 'center',
  gap: 1.5,
  // Centred when the column is a rail — an icon left-aligned in 72px looks
  // like a label went missing rather than like a deliberate rail.
  justifyContent: { xs: 'flex-start', sm: 'center', lg: 'flex-start' },
  // FULL BLEED — no side margin, no radius. The selected row runs edge to edge
  // of the column, as the reference draws it: a floating pill would read as a
  // button, and this is a place you are, not a thing you press.
  px: { xs: 2.5, sm: 0, lg: 2.5 },
  py: 1.5,
  color: isActive ? palette.primary['90'] : palette.neutral['70'],
  backgroundColor: isActive ? palette.portal.sidebarSelected : 'transparent',
  /*
   * The marker on the row you are on: a solid rule down its left edge.
   *
   * Every row carries the border, transparent when inactive, so arriving on a
   * section does not shift its label 3px to the right. Painting it only on the
   * active row would make the whole column twitch as you navigate.
   */
  borderLeft: `5px solid ${isActive ? palette.primary.dark : 'transparent'}`,
  fontSize: 14,
  fontWeight: isActive ? 600 : 500,
  textDecoration: 'none',
  cursor: 'pointer',
  // The hover tint must not wash over the selected row and make the two
  // states look alike — the active fill wins at both rest and hover.
  '&:hover': {
    backgroundColor: isActive ? palette.portal.sidebarSelected : palette.primary['10'],
  },
});

/**
 * The column right of the sidebar: an optional banner, then the scrolling well.
 *
 * A column rather than putting the banner inside `main`, because `main` is the
 * region that scrolls — a banner in there would scroll away, and a standing
 * reminder that scrolls off is not a standing reminder. `minHeight: 0` for the
 * same reason `bodySx` needs it: without it the flex child refuses to shrink
 * below its content and `main` never gets a definite height to scroll against.
 */
export const mainColumnSx: SxProps<Theme> = {
  flex: 1,
  minWidth: 0,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
};

/** The one scrolling region on a portal screen. */
export const mainSx: SxProps<Theme> = {
  flex: 1,
  minWidth: 0,
  minHeight: 0,
  overflowY: 'auto',
  // The design's content well: 20px, tightening to 16px on narrow screens.
  p: { xs: 2, md: 2.5 },
};

/**
 * The row's label — present in the DOM at every width, hidden on the rail.
 *
 * `display: none` rather than dropping it from the markup: the accessible name
 * of each row comes from this text, so removing it would leave a nav of
 * unlabelled links between `sm` and `lg`. Hidden text is still read out, and
 * the rail also carries a `title` for the pointer.
 */
/** The unread count on the Messages row's icon (KAN-2491) — the bell's red badge, on the sidebar's ground. */
export const navCountSx: SxProps<Theme> = {
  '& .MuiBadge-badge': {
    minWidth: 16,
    height: 16,
    px: 0.5,
    fontSize: 10,
    fontWeight: 600,
    color: palette.solid.white,
    backgroundColor: palette.negative['50'],
    border: `1.5px solid ${palette.portal.sidebar}`,
  },
};

export const navLabelSx: SxProps<Theme> = {
  display: { xs: 'inline', sm: 'none', lg: 'inline' },
  whiteSpace: 'nowrap',
};
