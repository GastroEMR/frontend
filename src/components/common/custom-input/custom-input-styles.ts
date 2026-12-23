import { palette } from '../../../theme/palette';
import { PLACEHOLDER_FONT_SIZE } from '../../../theme';

export const errorStyle = {
  color: palette.negative.main, // Error Red from Figma
  fontSize: "12px",
  marginTop: "4px",
  fontWeight: 400,
  lineHeight: "1.2",
};

export const customInputStyles = {
  textFieldRoot: {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    padding: "6px 12px", // vertical padding tuned so the field renders at 40px
    gap: "8px",
    width: "100%",
    minHeight: "40px", // Figma input height — matches CustomSelect / DatePicker (40px)
    background: palette.solid.white,
    // Neutral/20, matching CustomSelect: at Neutral/10 the input outline was a
    // shade off white and read as borderless next to the selects.
    border: `1px solid ${palette.neutral['20']}`,
    boxShadow: "none", // Removed shadow to match Figma
    borderRadius: "6px",
    "&:hover": {
      borderColor: palette.neutral['30'],
      boxShadow: "none", // Explicitly remove shadow on hover
    },
    // Active-field affordance: primary border + soft ring while focused.
    "&:focus-within": {
      borderColor: palette.primary.main,
      boxShadow: `0 0 0 3px ${palette.primary['00']}`,
    },
    "&.disabled": {
      backgroundColor: palette.neutral['05'], // Neutral/5 from Figma
      borderColor: palette.neutral['10'], // Neutral/10 from Figma
      cursor: "not-allowed",
    },
  },
  textFieldInput: {
    flex: 1,
    border: "none",
    outline: "none",
    background: "transparent",
    fontFamily: "inherit", // textareas default to monospace without this
    // "&:focus-visible": {
    //   outline: `2px solid ${palette.primary.main}`,
    //   outlineOffset: "-2px",
    // },
    fontStyle: "normal",
    fontWeight: 400,
    fontSize: "16px", // Increased from 14px to match Figma
    lineHeight: "1.5", // 150% line height
    color: palette.text.primary, // Neutral/80 from Figma
    width: "100%",
    minWidth: 0, // Prevent overflow
    boxSizing: "border-box",
    "&::placeholder": {
      color: palette.neutral['40'], // Neutral/40 from Figma
      fontWeight: 400,
      fontSize: PLACEHOLDER_FONT_SIZE, // a step below the 16px value it stands in for
      lineHeight: "1.5",
      opacity: 1, // Ensure placeholder is visible
    },
    "&.disabled": {
      color: palette.neutral['40'], // Neutral/40 from Figma
      cursor: "not-allowed",
    },
    // For single-line inputs (not textarea), prevent placeholder overflow
    "&:not(textarea)": {
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      "&::placeholder": {
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      },
    },
  },
  textFieldError: {
    borderColor: palette.negative.main, // Error Red from Figma
    "&:focus-within": {
      borderColor: palette.negative.main, // Error Red from Figma
      boxShadow: `0 0 0 3px ${palette.negative['01']}`,
    },
    "&:hover": {
      borderColor: palette.negative.main, // Error Red from Figma
      boxShadow: "none",
    },
  },
  iconStyle: {
    width: "20px", // Increased from 18px to match Figma
    height: "20px",
    color: palette.text.primary, // Neutral/80 from Figma
    flexShrink: 0,
  },
  // Additional styles for different states
  // textFieldFocus: {
  //   borderColor: "#439322", // Primary Green from Figma
  //   "& input": {
  //     // color: "#439322", // Primary Green text when focused
  //   },
  // },
  textFieldDisabled: {
    backgroundColor: palette.neutral['05'], // Neutral/5 from Figma
    borderColor: palette.neutral['10'], // Neutral/10 from Figma
    cursor: "not-allowed",
    "& input": {
      color: palette.neutral['40'], // Neutral/40 from Figma
      cursor: "not-allowed",
    },
    "& .iconStyle": {
      color: palette.neutral['40'], // Neutral/40 from Figma
    },
  },
};
