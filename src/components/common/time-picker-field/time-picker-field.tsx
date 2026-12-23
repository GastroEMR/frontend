import { Stack, Typography } from "@mui/material";
import { LocalizationProvider } from "@mui/x-date-pickers";
// The desktop picker on every device (as the date fields do): the plain `TimePicker` swaps to a touch clock
// dialog on phones and touch emulation, so the same field looked different on each screen.
import { DesktopTimePicker } from "@mui/x-date-pickers/DesktopTimePicker";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import dayjs, { type Dayjs } from "../../../lib/dayjs";
import { useCallback, useEffect, useMemo, useState } from "react";
import { palette } from '../../../theme/palette';
import { msg } from "../../../lib/field-schemas";
import { errorStyle } from "../custom-input/custom-input-styles";
import { TIME_FORMAT } from '../../../lib/formatters';

type TimePickerFieldProps = {
  onChange: (value: string) => void;
  width?: string;
  value: string;
  hasError?: boolean;
  errorMessage?: string;
  disabled?: boolean;
  /**
   * Text size inside the field. Defaults to 16px to match `CustomInput`.
   *
   * Overridable because `hh:mm aa` plus the clock adornment needs ~180px at
   * 16px, which is more than a dense grid of these can spare — dropping to 14px
   * buys back the width without the value clipping.
   */
  fontSize?: string;
  /**
   * Whether the field offers a clear button. Defaults to true.
   *
   * Worth turning off in a dense grid: the button is an end adornment that
   * reserves roughly 40px whether or not it is visible, which — beside the clock
   * icon at the other end — is most of a narrow field's width.
   */
  showClearIcon?: boolean;
};

const TimePickerField = (props: TimePickerFieldProps) => {
  const {
    onChange,
    hasError: fieldError,
    errorMessage,
    width,
    value,
    disabled,
    fontSize = "16px",
    showClearIcon = true,
  } = props;
  const [timeValue, setTimeValue] = useState<string>(value);
  // Set while the typed text does not parse as hh:mm AM/PM (MUI reports it
  // through `onError`); cleared as soon as it does. Shown ahead of the form's
  // own message so a half-typed time reads as a format problem, not "required".
  const [formatError, setFormatError] = useState<string | null>(null);
  const hasError = fieldError || formatError !== null;

  // Check if TimePicker is inside a drawer
  const isInsideDrawer = useMemo(() => 
    document.querySelector('.MuiDrawer-root') !== null,
    []
  );

  useEffect(() => {
    // Sync the internal mirror when the controlled `value` prop changes
    // (e.g. form reset / rehydrate). Legitimate controlled-input sync.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTimeValue(value);
  }, [value]);

  const handleTimeChange = useCallback((
    value: Dayjs | null,
  ) => {
    // Guard against partial/invalid input while typing — value.toISOString()
    // throws "RangeError: Invalid time value" on an incomplete date.
    if (value && value.isValid()) {
      // The picked wall-clock time, on the picker value's own clock (the app's zone).
      const formattedTime = value.format('HH:mm');
      setTimeValue(formattedTime);
      onChange(formattedTime);
    } else {
      // Handle clear button click
      setTimeValue("");
      onChange("");
    }
  }, [onChange]);

  const timePickerValue = useMemo(() => {
    return timeValue ? dayjs(`2023-01-01T${timeValue}`) : null;
  }, [timeValue]);

  const timePickerStyles = useMemo(
    () => ({
      // Covers both picker generations: the legacy input, and the sectioned
      // field MUI renders for an editable time.
      "& .MuiPickersInputBase-root, & .MuiPickersSectionList-root": {
        fontSize,
      },
      "& .MuiInputBase-input": {
        fontSize, // Match custom input font size
        padding: "8px 12px", // Match custom input padding
        borderRadius: "6px", // Match custom input border radius
        color: palette.neutral['80'], // Match custom input text color
        backgroundColor: "transparent",
        border: "none",
        outline: "none",
        "&:focus": {
          outline: "none",
        },
      },
      "& .MuiOutlinedInput-root": {
        borderRadius: "6px", // Match custom input border radius
        minHeight: "36px", // Match custom input min height
        height: "40px", // Same as CustomInput / CustomSelect (40px)
        backgroundColor: palette.solid.white, // White background
        border: hasError ? `1px solid ${errorStyle.color}` : `1px solid ${palette.neutral['10'] as string}`, // Match custom input border
        borderWidth: "1px !important", // Keep border width constant
        boxShadow: "none",
        outline: "none",
        "&:hover": {
          borderColor: hasError ? errorStyle.color : palette.neutral['10'], // Match custom input hover
          borderWidth: "1px !important", // Keep border width constant on hover
        },
        "&.Mui-focused": {
          borderColor: hasError ? errorStyle.color : palette.neutral['10'], // Match custom input focus
          borderWidth: "1px !important", // Keep border width constant on focus
          boxShadow: "none",
          outline: "none",
        },
        "& fieldset": {
          border: "none !important", // Remove default fieldset border
          borderWidth: "0 !important", // Ensure no border width
        },
      },
      "& .MuiPickersInputBase-root": {
        height: "40px",
        borderRadius: "6px",
        backgroundColor: palette.solid.white, // White background
        border: hasError ? `1px solid ${errorStyle.color}` : `1px solid ${palette.neutral['10'] as string}`, // Match custom input border
        borderWidth: "1px !important", // Keep border width constant
        boxShadow: "none",
        outline: "none",
        "&:hover": {
          borderColor: hasError ? errorStyle.color : palette.neutral['10'], // Match custom input hover
          borderWidth: "1px !important", // Keep border width constant on hover
        },
        "&.Mui-focused": {
          borderColor: hasError ? errorStyle.color : palette.neutral['10'], // Match custom input focus
          borderWidth: "1px !important", // Keep border width constant on focus
          boxShadow: "none",
          outline: "none",
        },
        "& fieldset": {
          border: "none !important", // Remove default fieldset border
          borderWidth: "0 !important", // Ensure no border width
        },
      },
      "& .MuiOutlinedInput-root.Mui-error": {
        "& fieldset": {
          border: "none !important", // Remove fieldset border even on error
          borderWidth: "0 !important",
        },
      },
      "& .MuiPickersInputBase-root.Mui-error": {
        "& fieldset": {
          border: "none !important", // Remove fieldset border even on error
          borderWidth: "0 !important",
        },
      },
    }),
    [hasError, fontSize]
  );

  return (
    <Stack width={width || "100%"}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <DesktopTimePicker
          format={TIME_FORMAT}
          onChange={handleTimeChange}
          onError={(reason) => setFormatError(reason === 'invalidDate' ? msg.timeFormat : null)}
          value={timePickerValue}
          disabled={disabled}
          sx={timePickerStyles}
          slotProps={{
            field: { clearable: showClearIcon },
            openPickerIcon: { children: <AccessTimeIcon /> },
            inputAdornment: {
              position: "start",
            },
            popper: {
              sx: {
                zIndex: 1500, // Reasonable z-index
              },
              disablePortal: isInsideDrawer, // Disable portal when inside drawer
            },
          }}
        />
      </LocalizationProvider>
      <Typography 
        sx={{
          ...errorStyle,
          fontSize: "0.75rem",
          lineHeight: 1.66,
          letterSpacing: "0.03333em",
        }}
      >
        {formatError ?? (hasError ? errorMessage : "")}
      </Typography>
    </Stack>
  );
};

export default TimePickerField;
