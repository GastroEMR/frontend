import { createTheme } from '@mui/material/styles';
import { palette } from './palette';

/**
 * MUI theme built from the design tokens in `./palette`.
 * `components/common` styles read `theme.palette.{primary,grey,text,background,common,divider}`,
 * so those branches are mapped explicitly from the tokens.
 */
const theme = createTheme({
  palette: {
    primary: {
      main: palette.primary.main,
      dark: palette.primary.dark,
      light: palette.primary['00'],
      contrastText: palette.primary.contrastText,
    },
    secondary: {
      main: palette.secondary.main,
      dark: palette.secondary.dark,
    },
    error: {
      main: palette.negative.main,
    },
    success: {
      main: palette.positive.main,
    },
    warning: {
      main: palette.warning['50'],
    },
    info: {
      main: palette.informative['50'],
    },
    text: {
      primary: palette.text.primary,
      secondary: palette.text.secondary,
      disabled: palette.text.disabled,
    },
    background: {
      default: palette.background.default,
      paper: palette.solid.white,
    },
    common: {
      white: palette.common.white,
      black: '#000000',
    },
    divider: palette.divider,
    grey: {
      50: palette.grey[50],
      100: palette.grey[100],
      200: palette.grey[200],
      400: palette.grey[400],
      500: palette.grey[500],
      600: palette.grey[600],
      800: palette.grey[800],
      900: palette.grey[900],
    },
  },
  // MUI's defaults, stated so the scale is visible. Devices:
  // mobile xs (<600) · tablet sm/md (600–1199) · laptop lg (1200–1535) · desktop xl (1536+).
  breakpoints: {
    values: { xs: 0, sm: 600, md: 900, lg: 1200, xl: 1536 },
  },
  typography: {
    fontFamily: '"Inter", "Helvetica", "Arial", sans-serif',
  },

  /*
   * The stacking order, restated because `CustomDrawer` breaks MUI's.
   *
   * MUI's defaults are drawer 1200, modal 1300, snackbar 1400, tooltip 1500 —
   * a ladder that assumes a drawer sits below every popup. `CustomDrawer`
   * raises itself to `drawer + 200` (1400), which puts it *above* the modal
   * layer, and a modal layer below the drawer means every dropdown, dialog and
   * date picker opened inside one renders behind it.
   *
   * So the three layers above a drawer are moved above its real height. Fixing
   * it here rather than per component: the alternative was what the code was
   * already doing — a magic 1500 in the date picker, another in the time
   * picker, a 1600 in `CustomSelect` — and `CustomMultiSelect` never got one,
   * which is exactly how the Locations dropdown ended up behind the provider
   * drawer.
   */
  zIndex: {
    modal: 1500,
    snackbar: 1600,
    tooltip: 1700,
  },

  // White tooltips everywhere: any plain `<Tooltip>` picks this up, so no
  // wrapper component is needed. The border and shadow keep it visible when
  // it lands on a white surface.
  components: {
    // A date picker's calendar renders in its own portal, outside the popover
    // (a filter panel) that holds the field. The popover's focus trap pulled
    // focus back from the calendar on every click, which closed it unpicked
    // (Patients › Filters › Date of Birth). Dialogs and drawers already opt out.
    MuiPopover: {
      defaultProps: { disableEnforceFocus: true },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: palette.solid.white,
          color: palette.text.primary,
          border: `1px solid ${palette.neutral['10']}`,
          boxShadow: palette.shadow.md,
          fontSize: 12,
          lineHeight: 1.5,
        },
        arrow: {
          color: palette.solid.white,
          '&::before': { border: `1px solid ${palette.neutral['10']}` },
        },
      },
    },
  },
});

/**
 * Placeholder text, everywhere.
 *
 * A step below the value it stands in for, so a filled field reads as filled at
 * a glance rather than looking the same as an empty one. Shared rather than
 * repeated, because it is set in four places — `custom-input-styles`,
 * `CustomSelect`, `CustomMultiSelect` and `DatePickerField` — and three of them
 * silently disagreeing is exactly how it drifted before.
 */
export const PLACEHOLDER_FONT_SIZE = '14px';

export { palette };
export default theme;
