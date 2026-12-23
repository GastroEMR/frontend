import { palette } from '../../../../theme/palette';

export const editTextAreaStyle = {
  textArea: {
    border: `1px solid ${palette.neutral['20']}`,
    height: "40px",
    padding: "10px 12px",
    width: "100%",
    color: palette.text.primary,
    // Raw <textarea> defaults to the browser's MONOSPACE font — inherit the
    // app font (Inter) so textareas match every other input.
    fontFamily: "inherit",
    fontSize: "14px",
    fontWeight: "400 ",
    lineHeight: "150% ",
    letterSpacing: "0.25px ",
    borderRadius: "8px ",

    // Active-field affordance: primary border + soft ring while focused
    // (matches CustomInput's :focus-within treatment).
    "&:focus, &:focus-within": {
      outline: "none",
      borderColor: palette.primary.main,
      boxShadow: `0 0 0 3px ${palette.primary['00']}`,
    },

    "&::placeholder": {
      fontWeight: "400",
      fontSize: "15px",
      letterSpacing: "0.25%",
      lineHeight: "150%",
    },
  },
  errorMessage: {
    border: `1px solid ${palette.negative.main}`,
  },
};
