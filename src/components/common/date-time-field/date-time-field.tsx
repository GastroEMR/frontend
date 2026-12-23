import { Typography } from '@mui/material';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { DesktopDateTimePicker } from '@mui/x-date-pickers/DesktopDateTimePicker';
import { DateRangeIcon } from '@mui/x-date-pickers/icons';
import type { Dayjs } from '../../../lib/dayjs';
import { memo, useMemo, useState } from 'react';
import { DATETIME_FORMAT } from '../../../lib/formatters';
import { pickerBounds } from '../date-picker-field/picker-bounds';
import { errorStyle } from '../custom-input/custom-input-styles';
import {
  pickerDateTimePopperSx,
  pickerFieldSx,
} from '../date-picker-field/date-picker-styles';

/**
 * One instant — a date and a time in the same field.
 *
 * `DatePickerField`'s sibling for the punches on the Time Report, which are
 * real date-times rather than a date the caller pairs with a time. It shares
 * that component's chrome (`date-picker-styles.ts`) and leaves validation to
 * the form's zod schema, which is where the cross-field rules already live.
 */
export interface DateTimeFieldProps {
  value?: Dayjs | null;
  onChange: (value: Dayjs | null) => void;
  /** Whether field has validation error */
  hasError?: boolean;
  /** Error message to display */
  errorMessage?: string;
  /** Disable future date-times */
  disableFuture?: boolean;
  minDateTime?: Dayjs;
  maxDateTime?: Dayjs;
  disabled?: boolean;
  /** Whether to show clear icon */
  showClearIcon?: boolean;
  /** Empty-field prompt. Defaults to the expected format. */
  label?: string;
  /** Text size inside the field. Defaults to 16px to match `CustomInput`. */
  fontSize?: string;
}

const DateTimeField = ({
  value = null,
  onChange,
  hasError = false,
  errorMessage,
  disableFuture = false,
  minDateTime,
  maxDateTime,
  disabled = false,
  showClearIcon = true,
  label,
  fontSize = '16px',
}: DateTimeFieldProps) => {
  const sx = useMemo(() => pickerFieldSx(hasError, fontSize), [hasError, fontSize]);
  // Clearing one section (say the year) makes the picker emit an Invalid Date,
  // which the form stores as empty and hands back as null — and a null value
  // wipes every section. Keep feeding the partial value back while the form is
  // empty, so only that section clears and typing into it completes the date.
  const [draft, setDraft] = useState<Dayjs | null>(value);
  const shown = value === null && draft && !draft.isValid() ? draft : value;
  const handleChange = (next: Dayjs | null) => {
    setDraft(next);
    onChange(next);
  };
  // Same reason as `DatePickerField`: a punch is never in 1906, and the year
  // grid would otherwise scroll through two centuries to reach this one.
  const bounds = useMemo(
    () => pickerBounds({ minDate: minDateTime, maxDate: maxDateTime, disableFuture }),
    [minDateTime, maxDateTime, disableFuture],
  );

  return (
    <>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <DesktopDateTimePicker
          value={shown}
          onChange={handleChange}
          format={DATETIME_FORMAT}
          disableFuture={disableFuture}
          minDateTime={bounds.min}
          maxDateTime={bounds.max}
          disabled={disabled}
          // Don't show an error icon while the reader is still typing.
          onError={() => {}}
          slotProps={{
            textField: {
              fullWidth: true,
              error: hasError,
              placeholder: label ?? DATETIME_FORMAT,
            },
            field: { clearable: showClearIcon, onClear: () => handleChange(null) },
            openPickerIcon: { children: <DateRangeIcon /> },
            inputAdornment: { position: 'start' },
            popper: { sx: pickerDateTimePopperSx },
          }}
          sx={sx}
        />
      </LocalizationProvider>
      {hasError && errorMessage && (
        <Typography
          sx={{
            ...errorStyle,
            fontSize: '0.75rem',
            lineHeight: 1.5,
            letterSpacing: '0.03333em',
          }}
        >
          {errorMessage}
        </Typography>
      )}
    </>
  );
};

export default memo(DateTimeField);
