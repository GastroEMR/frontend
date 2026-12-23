import { palette } from '../../../../theme/palette';

export const customSelectStyles = {
  headerLabel: {},
};

export const selectInputStyle = {
  border: `1px solid ${palette.neutral['20']}`, // Default border - show always
  outline: "none",
  "& .MuiSelect-select": {
    display: "flex",
    alignItems: "center",
    paddingRight: "32px !important",
    padding: "6px 12px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  "& .MuiSelect-icon": {
    right: "8px",
    pointerEvents: "none",
  },
  ".MuiOutlinedInput-notchedOutline": {
    border: "none !important", // Remove MUI default border completely
    boxShadow: "none !important",
    outline: "none !important",
  },
  // No fixed height: same sizing recipe as CustomInput (8px vertical padding +
  // 14px/1.5 text + 1px borders ≈ 39px) so the two always render equal-height.
  boxSizing: "border-box",
  minHeight: "40px",
  width: "100%",
  borderRadius: "6px", // Match CustomInput border radius
  boxShadow: "none", // Remove shadow to match CustomInput
  "&:hover": {
    border: `1px solid ${palette.neutral['30']}`, // Keep same border on hover
    outline: "none",
  },
  // Active-field affordance: primary border + soft ring while focused
  // (matches CustomInput's :focus-within treatment).
  "&.Mui-focused": {
    outline: "none",
    border: `1px solid ${palette.primary.main}`,
    boxShadow: `0 0 0 3px ${palette.primary['00']}`,
  },
  "&:focus-visible": {
    outline: "none",
    border: `1px solid ${palette.primary.main}`,
    boxShadow: `0 0 0 3px ${palette.primary['00']}`,
  },
  // MUI puts cursor: default on the inner .MuiSelect-select when disabled, and
  // that inner div is the actual hover target — override it there too.
  "&.Mui-disabled": {
    cursor: "not-allowed",
    backgroundColor: palette.neutral['05'],
    "& .MuiSelect-select": { cursor: "not-allowed" },
  },

  "& .MuiInputBase-input": {
    display: "flex",
    alignItems: "center",
    padding: "6px 12px !important",
    fontSize: "16px",
    fontWeight: 400,
    lineHeight: "1.5",
    color: palette.text.primary,
    border: "none !important",
    outline: "none !important",
  },
  "&.Mui-error": {
    border: `0.5px solid ${palette.negative.main}`, // Match CustomInput error border
    padding: "0px!important",
    outline: "none",
  },
  "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
    border: "none !important", // Remove MUI focus border
    boxShadow: "none !important",
    outline: "none !important",
  },
  "&:hover .MuiOutlinedInput-notchedOutline": {
    border: "none !important", // Remove MUI hover border
    boxShadow: "none !important",
    outline: "none !important",
  },
  // Apply border to the root input element
  "& .MuiOutlinedInput-root": {
    border: `1px solid ${palette.neutral['30']} !important`, // Show border always
    outline: "none !important",
    borderRadius: "6px", // Match border radius
    "&:hover": {
      border: `1px solid ${palette.neutral['30']} !important`, // Keep same border on hover
      outline: "none !important",
    },
    "&.Mui-focused": {
      border: `1px solid ${palette.neutral['30']} !important`, // Keep border on focus
      outline: "none !important",
    },
  },
};
