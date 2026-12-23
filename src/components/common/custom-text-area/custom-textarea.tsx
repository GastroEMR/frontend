import { Box, styled, TextareaAutosize, Typography } from "@mui/material";
import type { ChangeEvent, FocusEvent, KeyboardEvent } from "react";
import { errorStyle } from "../custom-input/custom-input-styles";
import { editTextAreaStyle } from "./widgets/custom-textarea-widgets";
import { palette } from '../../../theme/palette';

export interface CustomTextAreaProps {
  placeholder: string;
  name: string;
  value: string | number | undefined;
  minRow: number;
  maxRow?: number;
  onChange: (e: ChangeEvent<HTMLTextAreaElement>) => void;
  onBlur?: (e: FocusEvent<HTMLTextAreaElement>) => void;
  onKeyDown?: (e: KeyboardEvent<HTMLTextAreaElement>) => void;
  isDisabled?: boolean;
  hasError?: boolean;
  errorMessage?: string;
  defaultValue?: string;
  /** When true, hides the manual resize grip so the field can't be dragged larger. */
  disableResize?: boolean;
  /** Focus on mount — for a dialog whose only field is this one. */
  autoFocus?: boolean;
  /** The accessible name when the visible label is not tied to the box. */
  ariaLabel?: string;
  /** Stops typing at this many characters and shows a "12/500" counter. */
  maxLength?: number;
}

const StyledTextarea = styled(TextareaAutosize, {
  shouldForwardProp: (prop) => prop !== 'hasError' && prop !== 'disableResize',
})<{ hasError?: boolean; disableResize?: boolean }>(
  ({ hasError, disableResize }) => ({
    ...editTextAreaStyle.textArea,
    borderColor: hasError ? palette.negative.main : palette.neutral['20'],
    ...(disableResize ? { resize: 'none' as const } : {}),
    "&:focus": {
      borderRadius: "8px",
      height: "40px",
      padding: "10px 12px",
      fontSize: "14px",
      letterSpacing: "0.25%",
      lineHeight: "150%",
    },
  }),
);

const ErrorTypography = styled(Typography)({
  ...errorStyle,
});

function CustomTextArea(props: CustomTextAreaProps) {
  return (
    <>
      <StyledTextarea
        hasError={props.hasError}
        disableResize={props.disableResize}
        disabled={props.isDisabled && props.isDisabled}
        minRows={props.minRow}
        maxRows={props.maxRow || 10}
        draggable={false}
        autoFocus={props.autoFocus}
        name={props.name}
        aria-label={props.ariaLabel}
        maxLength={props.maxLength}
        placeholder={props.placeholder}
        defaultValue={props.defaultValue}
        value={props.value ? props.value : ""}
        onChange={props.onChange}
        onBlur={props.onBlur}
        onKeyDown={props.onKeyDown}
        className={props.hasError ? `${editTextAreaStyle.errorMessage}` : ""}

      />
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
        <ErrorTypography
          sx={{
            ...errorStyle,
            fontSize: "0.75rem",
            lineHeight: 1.66,
            letterSpacing: "0.03333em",
          }}
        >
          {props.hasError ? props.errorMessage : ""}
        </ErrorTypography>
        {props.maxLength && (
          <Typography aria-live="polite" sx={{ fontSize: "0.75rem", lineHeight: 1.66, color: palette.neutral['40'], flexShrink: 0 }}>
            {String(props.value ?? "").length}/{props.maxLength}
          </Typography>
        )}
      </Box>
    </>
  );
}

export default CustomTextArea;
