import React from 'react';
import { Box, Tooltip, Typography } from '@mui/material';
import { palette } from '../../../theme/palette';
import { buttonSx, iconSx, textSx, type ButtonVariant, type ButtonSize } from './custom-buttons-styles';

export interface CustomButtonProps {
  children?: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  /** Inline overrides applied last, over every state (callers pass `fontSize` and the referral sizing presets). */
  sx?: React.CSSProperties;
  type?: 'button' | 'submit' | 'reset';
  /** The id of the form a submit button outside it submits (a dialog's fixed footer). */
  form?: string;
  /** Hover text, for an icon-only button whose action its icon alone does not say. */
  tooltip?: string;
  'aria-label'?: string;
  'data-testid'?: string;
}

export default function CustomButton({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  disabled = false,
  loading = false,
  icon,
  onClick,
  sx,
  type = 'button',
  form,
  tooltip,
  'aria-label': ariaLabel,
  'data-testid': dataTestId,
}: CustomButtonProps) {
  const inactive = disabled || loading;
  const label = children && (
    <Typography
      component="div"
      sx={{
        ...textSx,
        ...(variant === 'primary' && { color: palette.solid.white }),
        ...(inactive && { color: 'text.disabled' }),
      }}
    >
      {children}
    </Typography>
  );

  const button = (
    // A flex parent shrinks this wrapper to its content, so fullWidth has to widen it too.
    <div style={fullWidth ? { width: '100%' } : undefined}>
    <Box
      component="button"
      type={type}
      form={form}
      disabled={inactive}
      onClick={onClick}
      sx={buttonSx(variant, size, fullWidth)}
      style={sx}
      aria-label={ariaLabel}
      data-testid={dataTestId}
      data-variant={variant}
      aria-disabled={inactive}
    >
      {loading ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Box
            sx={{
              width: '16px',
              height: '16px',
              border: '2px solid transparent',
              borderTop: `2px solid ${disabled ? palette.neutral['20'] : 'currentColor'}`,
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
              '@keyframes spin': {
                '0%': { transform: 'rotate(0deg)' },
                '100%': { transform: 'rotate(360deg)' },
              },
            }}
          />
          {label}
        </Box>
      ) : icon && children ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Box sx={{ ...iconSx(size), ...(inactive && { color: 'text.disabled' }) }}>{icon}</Box>
          {label}
        </Box>
      ) : icon ? (
        <Box sx={{ ...iconSx(size), ...(inactive && { color: 'text.disabled' }) }}>{icon}</Box>
      ) : (
        label
      )}
    </Box>
    </div>
  );
  // The wrapping div hears the hover, so a disabled button still says what it does.
  return tooltip ? <Tooltip title={tooltip}>{button}</Tooltip> : button;
}
