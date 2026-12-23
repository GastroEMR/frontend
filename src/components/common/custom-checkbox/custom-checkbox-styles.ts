import { styled } from '@mui/material/styles';
import { Box, FormControlLabel } from '@mui/material';
import { palette } from '../../../theme/palette';

const colors = {
  primary: {
    main: palette.primary.main as string,
    light: palette.primary['00'] as string,
    dark: palette.primary.dark as string,
  },
  neutral: {
    1: palette.neutral['00'] as string,
    5: palette.neutral['05'] as string,
    40: palette.neutral['40'] as string,
    60: palette.neutral['50'] as string,
    80: palette.text.primary as string,
  },
  white: palette.solid.white as string,
};

// Size variants
const sizes = {
  sm: {
    checkbox: 16,
    borderRadius: 4,
    iconSize: 12,
    strokeWidth: 1.67,
  },
  md: {
    checkbox: 20,
    borderRadius: 6,
    iconSize: 14,
    strokeWidth: 2,
  },
};

// Base checkbox container
export const CheckboxContainer = styled(Box, {
  shouldForwardProp: (prop) => !['size', 'checked', 'disabled'].includes(prop as string),
})<{
  size: 'sm' | 'md';
  checked: boolean;
  disabled: boolean;
}>(({ size, checked, disabled }) => {
  const sizeConfig = sizes[size];
  
  let backgroundColor = colors.white;
  let borderColor = colors.neutral[40];
  
  // Checked wins over disabled: a read-only box still has to say which
  // answers were ticked — a disabled square that looks identical whether it
  // is checked or not is a form nobody can read back.
  if (checked) {
    backgroundColor = colors.primary.light;
    borderColor = colors.primary.main;
  } else if (disabled) {
    backgroundColor = colors.neutral[1];
    borderColor = colors.neutral[5];
  }
  
  return {
    width: sizeConfig.checkbox,
    height: sizeConfig.checkbox,
    borderRadius: sizeConfig.borderRadius,
    border: `1px solid ${borderColor}`,
    backgroundColor,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: disabled ? 'not-allowed' : 'pointer',
    // Removed transition for instant response
    position: 'relative',
    // Use CSS :hover for better performance (no state updates)
    '&:hover': {
      ...(!disabled && !checked && {
        backgroundColor: colors.primary.light,
        borderColor: colors.primary.dark,
      }),
    },
    // Active-field affordance: visible primary ring + border while focused
    // (the old pale ring was invisible on white cards).
    ...(!disabled && {
      '&:focus-visible': {
        outline: 'none',
        boxShadow: `0px 0px 0px 3px ${colors.primary.light}`,
        borderColor: colors.primary.main,
      },
    }),
  };
});

// Check icon
export const CheckIcon = styled('svg', {
  shouldForwardProp: (prop) => !['size', 'checked', 'disabled'].includes(prop as string),
})<{
  size: 'sm' | 'md';
  checked: boolean;
  disabled: boolean;
}>(({ size, checked }) => {
  const sizeConfig = sizes[size];
  
  const strokeColor = colors.primary.main;
  
  return {
    width: sizeConfig.iconSize,
    height: sizeConfig.iconSize,
    stroke: strokeColor,
    strokeWidth: sizeConfig.strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    fill: 'none',
    opacity: checked ? 1 : 0,
    // Removed transition for instant response
  };
});

// Minus icon for indeterminate state
export const MinusIcon = styled('svg', {
  shouldForwardProp: (prop) => !['size', 'checked', 'disabled'].includes(prop as string),
})<{
  size: 'sm' | 'md';
  checked: boolean;
  disabled: boolean;
}>(({ size, checked }) => {
  const sizeConfig = sizes[size];
  
  const strokeColor = colors.primary.main;
  
  return {
    width: sizeConfig.iconSize,
    height: sizeConfig.iconSize,
    stroke: strokeColor,
    strokeWidth: sizeConfig.strokeWidth,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    fill: 'none',
    opacity: checked ? 1 : 0,
    // Removed transition for instant response
  };
});

// Custom FormControlLabel
export const CustomFormControlLabel = styled(FormControlLabel, {
  shouldForwardProp: (prop) => !['size', 'disabled'].includes(prop as string),
})<{
  size: 'sm' | 'md';
  disabled: boolean;
}>(({ size, disabled }) => {
  const gap = size === 'sm' ? 8 : 12;
  
  return {
    margin: 0,
    alignItems: 'center', // Changed from 'flex-start' to 'center' for proper alignment
    gap: gap,
    '& .MuiFormControlLabel-label': {
      fontSize: size === 'sm' ? '14px' : '16px',
      lineHeight: size === 'sm' ? 1.6 : 1.6,
      color: disabled ? colors.neutral[40] : colors.neutral[80],
      margin: 0,
      paddingTop: 0, // Removed the padding that was causing misalignment
    },
  };
});

// Supporting text container
export const SupportingTextContainer = styled(Box, {
  shouldForwardProp: (prop) => !['size', 'disabled'].includes(prop as string),
})<{
  size: 'sm' | 'md';
  disabled: boolean;
}>(({ size, disabled }) => {
  return {
    fontSize: size === 'sm' ? '14px' : '16px',
    lineHeight: size === 'sm' ? 1.6 : 1.6,
    color: disabled ? colors.neutral[40] : colors.neutral[60],
    marginTop: size === 'sm' ? '2px' : '2px',
  };
});

// Main container for checkbox with text
export const CheckboxWithTextContainer = styled(Box, {
  shouldForwardProp: (prop) => !['size'].includes(prop as string),
})<{
  size: 'sm' | 'md';
}>(({ size }) => {
  return {
    display: 'flex',
    flexDirection: 'column',
    gap: size === 'sm' ? '2px' : '2px',
  };
});
