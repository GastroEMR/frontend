import { alpha, type CSSObject } from '@mui/material/styles';
import theme from '../../../theme';
import { palette } from '../../../theme/palette';

export type ButtonVariant = 'primary' | 'outline' | 'danger' | 'outline-danger' | 'text';

export type ButtonSize = 'sm' | 'md';

const FONT_FAMILY = '"Inter", sans-serif';

const sizeConfig: Record<ButtonSize, { padding: string; height: string; iconSize: string }> = {
  sm: { padding: '8px 16px', height: '32px', iconSize: '16px' },
  md: { padding: '10px 16px', height: '38px', iconSize: '18px' },
};

const primary = theme.palette.primary.main;
const negative = palette.negative.main;

const variantStyles: Record<ButtonVariant, CSSObject> = {
  primary: {
    backgroundColor: primary,
    color: theme.palette.primary.contrastText,
    boxShadow: `0 4px 4px ${alpha(primary, 0.2)}`,
    '&:hover': {
      backgroundColor: theme.palette.primary.dark,
      boxShadow: `0 4px 8px ${alpha(primary, 0.3)}`,
      transform: 'translateY(-1px)',
    },
    '&:focus-visible': {
      backgroundColor: primary,
      boxShadow: `0 0 0 3px ${alpha(primary, 0.3)}`,
    },
    '&:active': {
      backgroundColor: theme.palette.primary.dark,
      transform: 'translateY(0)',
    },
  },
  /*
   * Filled red, for the one action in a group that cannot be undone.
   *
   * Outlined would put it on the same footing as its neighbours — in a row of
   * seven bulk actions, Delete has to be the one that looks different before
   * it is read.
   */
  danger: {
    backgroundColor: negative,
    color: palette.solid.white,
    boxShadow: `0 4px 4px ${alpha(negative, 0.2)}`,
    '&:hover': {
      backgroundColor: palette.negative['70'],
      boxShadow: `0 4px 8px ${alpha(negative, 0.3)}`,
      transform: 'translateY(-1px)',
    },
    '&:focus-visible': {
      backgroundColor: negative,
      boxShadow: `0 0 0 3px ${alpha(negative, 0.3)}`,
    },
    '&:active': {
      backgroundColor: palette.negative['70'],
      transform: 'translateY(0)',
    },
  },
  /*
   * The app's secondary button — Cancel, Filters, Edit Details and about
   * thirty others.
   *
   * Label and border both sit at the neutral/80 step. They were `text.secondary`
   * on `divider`, which measured 4.97:1 and read as disabled beside a filled
   * primary; at 80 the label is 14.7:1 and the border is actually visible.
   *
   * Every interaction is a light green wash rather than the old grey, so a
   * secondary button answers to the brand on hover without competing with the
   * primary one at rest.
   */
  outline: {
    // White, not transparent: on the app's grey page ground a see-through
    // fill read as a grey button. Grey is the outline, white is the button.
    backgroundColor: palette.solid.white,
    color: palette.neutral['80'],
    border: `1px solid ${palette.neutral['80']}`,
    '&:hover': {
      backgroundColor: palette.secondary['10'],
      borderColor: primary,
      color: palette.primary['90'],
      transform: 'translateY(-1px)',
    },
    '&:focus-visible': {
      backgroundColor: palette.solid.white,
      borderColor: primary,
      color: primary,
      boxShadow: `0 0 0 3px ${alpha(primary, 0.1)}`,
    },
    '&:active': {
      backgroundColor: theme.palette.grey[100],
      transform: 'translateY(0)',
    },
  },
  /* Outlined red: a destructive action that sits beside the primary one (Deactivate User). */
  'outline-danger': {
    backgroundColor: palette.solid.white,
    color: negative,
    border: `1px solid ${negative}`,
    '&:hover': {
      backgroundColor: palette.negative['01'],
      borderColor: palette.negative['70'],
      color: palette.negative['70'],
      transform: 'translateY(-1px)',
    },
    '&:focus-visible': {
      boxShadow: `0 0 0 3px ${alpha(negative, 0.15)}`,
    },
    '&:active': {
      backgroundColor: palette.negative['05'],
      transform: 'translateY(0)',
    },
  },
  text: {
    backgroundColor: 'transparent',
    color: primary,
    padding: '8px 12px',
    '&:hover': {
      backgroundColor: alpha(primary, 0.05),
      transform: 'translateY(-1px)',
    },
    '&:focus-visible': {
      backgroundColor: 'transparent',
      boxShadow: `0 0 0 3px ${alpha(primary, 0.2)}`,
    },
    '&:active': {
      backgroundColor: alpha(primary, 0.1),
      transform: 'translateY(0)',
    },
  },
};

/** The `<button>` itself: base + variant, with `:disabled` overriding every state. */
export const buttonSx = (variant: ButtonVariant, size: ButtonSize, fullWidth: boolean): CSSObject => {
  const config = sizeConfig[size] ?? sizeConfig.md;
  return {
    fontFamily: FONT_FAMILY,
    fontSize: '14px',
    fontWeight: 500,
    lineHeight: 1.15,
    textTransform: 'none',
    borderRadius: '6px',
    height: config.height,
    width: fullWidth ? '100%' : 'auto',
    minWidth: fullWidth ? '100%' : 'auto',
    maxWidth: fullWidth ? '100%' : 'none',
    padding: config.padding,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    cursor: 'pointer',
    border: 'none',
    outline: 'none',
    transition: 'all 0.2s ease-in-out',
    position: 'relative',
    overflow: 'hidden',
    boxSizing: 'border-box',
    whiteSpace: 'nowrap',
    ...(variantStyles[variant] ?? variantStyles.primary),
    '&:disabled': {
      backgroundColor: theme.palette.grey[100],
      color: theme.palette.text.disabled,
      border: `1px solid ${theme.palette.grey[200]}`,
      cursor: 'not-allowed',
      transform: 'none',
      boxShadow: 'none',
    },
  };
};

export const textSx = {
  fontFamily: FONT_FAMILY,
  fontSize: '14px !important',
  fontWeight: 500,
  lineHeight: '1.15 !important',
  color: 'inherit',
};

export const iconSx = (size: ButtonSize) => ({
  fontSize: (sizeConfig[size] ?? sizeConfig.md).iconSize,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: 'inherit',
});
