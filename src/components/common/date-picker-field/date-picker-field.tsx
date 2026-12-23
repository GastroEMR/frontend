import { Typography } from "@mui/material";
import {
  LocalizationProvider,
} from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { DesktopDatePicker } from "@mui/x-date-pickers/DesktopDatePicker";
import { DateRangeIcon } from "@mui/x-date-pickers/icons";
import dayjs, { type Dayjs } from "../../../lib/dayjs";
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { msg } from '../../../lib/field-schemas';
import { DATE_FORMAT } from '../../../lib/formatters';
import { errorStyle } from "../custom-input/custom-input-styles";
import { pickerBounds } from "./picker-bounds";
import { pickerFieldSx, pickerPopperSx } from "./date-picker-styles";
import { INVALID_DATE, isMaskableFormat } from "./date-mask";
import MaskedDateField from "./masked-date-field";

// Enable custom parse format plugin
dayjs.extend(customParseFormat);

export interface DatePickerProps {
  /** Field name for form handling */
  name?: string;
  /** Custom styles for the component */
  styles?: React.CSSProperties;
  /** Whether to use custom styling */
  useCustomStyle?: boolean;
  /** Current selected date value */
  value?: Dayjs | null;
  /** Maximum selectable date */
  maxDate?: Dayjs;
  /** Minimum selectable date */
  minDate?: Dayjs;
  /** Said instead of "Invalid date." for a day before `minDate`, when the bound has a meaning worth naming. */
  minDateMessage?: string;
  /** Said instead of "Invalid date." for a day after `maxDate` (e.g. a From after its To). */
  maxDateMessage?: string;
  /** Callback fired when date changes */
  onChange: (date: Dayjs | null) => void;
  /**
   * Fired with the field's own complaint (a malformed or out-of-range date)
   * and with `null` once it is resolved. `onChange` never carries an invalid
   * date, so without this a form holding the previous value cannot tell that
   * the box now shows something it must not submit.
   */
  onError?: (message: string | null) => void;
  /**
   * A rule checked when the user leaves the box holding a real date (e.g. "at
   * least 18 years old"). Returns the message, or `null` when the date passes.
   */
  validateOnBlur?: (date: Dayjs) => string | null;
  /** Whether field has validation error */
  hasError?: boolean;
  /** Error message to display */
  errorMessage?: string;
  /** Disable future dates */
  disableFuture?: boolean;
  /** Field label/placeholder */
  label?: string;
  /** Disable past dates */
  disablePast?: boolean;
  /** Use white background */
  bgWhite?: boolean;
  /** Date format string */
  format?: string;
  /** Whether the field is disabled */
  disabled?: boolean;
  /** Whether to show clear icon */
  showClearIcon?: boolean;
  /**
   * Which calendar views to offer. Defaults to year → month → day; pass
   * `['year', 'month']` for a month-and-year picker (a card expiry, a billing
   * period) — the day view has nothing to choose in those.
   */
  views?: ('year' | 'month' | 'day')[];
  /** Which view opens first. Defaults to the first entry in `views`. */
  openTo?: 'year' | 'month' | 'day';
  /**
   * Text size inside the field. Defaults to 16px to match `CustomInput`.
   *
   * Overridable because `MM-DD-YYYY` plus the calendar icon needs a wide field
   * at 16px, which is more than a dense grid of these can spare.
   */
  fontSize?: string;
}
/**
 * Year → month → day. MUI's own default for a desktop picker is
 * `['year', 'day']`, which drops you on the days of whatever month you landed
 * in: reaching March 1990 from September meant six taps of the back arrow.
 * The month view is the missing step, and it costs one click on the header.
 */
const DEFAULT_VIEWS: ('year' | 'month' | 'day')[] = ['year', 'month', 'day'];

const DatePickerField = (props: DatePickerProps) => {
  const {
    hasError = false,
    onChange,
    value,
    useCustomStyle = false,
    maxDate,
    disableFuture = false,
    disablePast = false,
    label,
    minDate,
    minDateMessage,
    maxDateMessage,
    views,
    openTo,
    format = DATE_FORMAT,
    errorMessage,
    disabled = false,
    showClearIcon = true,
    fontSize = "16px",
    onError,
    validateOnBlur,
  } = props;

  const resolvedViews = views ?? DEFAULT_VIEWS;
  const bounds = useMemo(
    () => pickerBounds({ minDate, maxDate, disablePast, disableFuture }),
    [minDate, maxDate, disablePast, disableFuture],
  );

  const [cleared, setCleared] = useState(false);
  const [internalValue, setInternalValue] = useState<Dayjs | null>(
    value && value.isValid() ? dayjs(value) : null,
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [prevValue, setPrevValue] = useState(value);

  // KAN-696: MUI reports every calendar click as a change — picking 2020 in
  // the year view hands back "today's month and day in 2020", which used to
  // land in the form (and the portal autosaved it) before any day was chosen.
  // Clicks in the earlier views now only steer the calendar; the value is
  // committed from the LAST view (the day, or the month for month/year
  // pickers). Closing before that restores what the field held.
  const finalView = resolvedViews[resolvedViews.length - 1];
  const startView = openTo ?? views?.[0] ?? 'day';
  const [view, setView] = useState<'year' | 'month' | 'day'>(startView);
  const [isOpen, setIsOpen] = useState(false);
  // A ref, not state: `onAccept` and `onClose` fire in the same tick and the
  // close must see the accept's reset.
  const isBrowsing = useRef(false);
  // Set as a day (or, for month pickers, a month) is pressed — before MUI
  // selects it. `onAccept` alone cannot tell that pick from Escape or a
  // click-away: MUI accepts the browsed date on those too.
  const pickedFinal = useRef(false);
  // What the field held when the calendar opened: put back if it is closed
  // mid-browse, typed text included.
  const beforeOpen = useRef<Dayjs | null>(null);
  const markPick = useMemo(() => ({
    onPointerDown: () => { pickedFinal.current = view === finalView; },
    onKeyDownCapture: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') pickedFinal.current = view === finalView;
    },
  }), [view, finalView]);

  useEffect(() => {
    if (cleared) {
      const timeout = setTimeout(() => {
        setCleared(false);
      }, 1500);

      return () => clearTimeout(timeout);
    }
  }, [cleared]);

  // Sync internal value with external value. An invalid one (the marker a
  // form stores after `onError`) is ignored: the typed text lives in the
  // picker's own state, and overwriting it would wipe what is being fixed.
  // Adjusted during render (not in an effect) so the old date never paints.
  // Compared by date, not identity: callers pass `dayjs(x)` built fresh on
  // every render, and treating each re-render as "a new value" snapped the
  // calendar back to the saved date mid-browse (KAN-696).
  const sameDate = (a?: Dayjs | null, b?: Dayjs | null) =>
    (!a && !b) || (!!a && !!b && a.isValid() && b.isValid() && a.isSame(b, 'day'));
  if (value !== prevValue) {
    setPrevValue(value);
  }
  if (value !== prevValue && !sameDate(value, prevValue)) {
    if (!value) {
      setInternalValue(null);
      setValidationError(null);
    } else if (value.isValid()) {
      setInternalValue(dayjs(value));
      // Clear validation error when value is set externally (e.g., form reset)
      setValidationError(null);
    }
  }

  const inputValue = useMemo(() => {
    return internalValue;
  }, [internalValue]);

  const validateDate = useCallback((
    dateValue: Dayjs | null,
  ): string | null => {
    if (!dateValue) {
      return null; // Allow null/empty values
    }

    const field = label ?? 'Date';
    if (!dateValue.isValid()) {
      return msg.invalid(field);
    }

    // A month/year picker hands back the 1st of the month; judged by the day,
    // the current month would already be "past" on the 2nd.
    const unit = resolvedViews.includes('day') ? 'day' : 'month';
    const today = dayjs().startOf(unit);
    const dateToCheck = dateValue.startOf(unit);

    // Check disablePast
    if (disablePast && dateToCheck.isBefore(today)) {
      return msg.notPast(field);
    }

    // Check disableFuture
    if (disableFuture && dateToCheck.isAfter(today)) {
      return msg.notFuture(field);
    }

    // The calendar's own range (the caller's min/max, else ~120 years back
    // and 10 ahead): a typed 1850 or 2099 is no more choosable than a clicked one.
    const minDateToCheck = dayjs(bounds.min).startOf('day');
    if (dateToCheck.isBefore(minDateToCheck)) {
      return (minDate && minDateMessage) || INVALID_DATE;
    }
    const maxDateToCheck = dayjs(bounds.max).startOf('day');
    if (dateToCheck.isAfter(maxDateToCheck)) {
      return (maxDate && maxDateMessage) || INVALID_DATE;
    }

    return null; // No validation error
  }, [label, resolvedViews, disablePast, disableFuture, bounds, minDate, minDateMessage, maxDate, maxDateMessage]);

  const masked = isMaskableFormat(format);

  const commit = useCallback((
    newValue: Dayjs | null,
  ) => {
    // Typed but not a real date: the masked field already said what is wrong.
    if (masked && newValue && !newValue.isValid()) return;

    // Validate the date
    const error = validateDate(newValue);
    setValidationError(error);
    onError?.(error);

    // Only call onChange if we have a valid date with no validation errors
    if (newValue && newValue.isValid() && !error) {
      onChange(newValue);
    } else if (newValue === null) {
      // Allow clearing the field
      setValidationError(null);
      onChange(null);
    } else if (error) {
      // If there's a validation error, don't call onChange
      // This prevents invalid dates from being accepted
    }
  }, [onChange, onError, validateDate, masked]);

  // A typed date refused only because of the min/max (As of before From) is judged again when that bound
  // moves (From cleared): it may now be fine, and then the caller must get it — otherwise the box shows a
  // date the page is not using. A complaint from the blur rule is not a bound's, and stays.
  const judgedBy = useRef(validateDate);
  useEffect(() => {
    const before = judgedBy.current;
    judgedBy.current = validateDate;
    if (before === validateDate || !validationError || !internalValue?.isValid()) return;
    if (before(internalValue) === validationError && validateDate(internalValue) === null) commit(internalValue);
  }, [validateDate, validationError, internalValue, commit]);

  const handleChange = useCallback((
    newValue: Dayjs | null,
  ) => {
    // Update internal value immediately for UI responsiveness
    setInternalValue(newValue);

    // A year / month click on the way to the final view: steer, don't commit.
    if (isOpen && view !== finalView) {
      isBrowsing.current = true;
      return;
    }
    isBrowsing.current = false;
    commit(newValue);
  }, [commit, isOpen, view, finalView]);

  // Picking the day the browse already sits on (10-10-2028 → 2026 → Feb → 10
  // is still 02-10-2026) changes nothing, so MUI sends no `onChange` — only
  // this accept. Without it the close below took the pick for a walk-away.
  const handleAccept = useCallback((accepted: Dayjs | null) => {
    if (!isBrowsing.current || !pickedFinal.current) return;
    isBrowsing.current = false;
    commit(accepted);
  }, [commit]);

  const handleTextError = useCallback((error: string | null) => {
    setValidationError(error);
    if (error) onError?.(error);
  }, [onError]);

  const handleOpen = useCallback(() => {
    pickedFinal.current = false;
    setView(startView);
    setIsOpen(true);
    beforeOpen.current = internalValue;
    // A typed date the field refused (12-31-2030 on a no-future field) would
    // open the calendar on a month with every day disabled. Hand the calendar
    // an invalid date instead: it then opens on `referenceDate` (the saved
    // date, else today), while the box keeps the typed text and its message.
    // Flagged as browsing so a close without a pick puts the text back.
    if (validationError && internalValue?.isValid()) {
      isBrowsing.current = true;
      setInternalValue(dayjs(null));
    }
  }, [startView, validationError, internalValue]);

  // Left the box holding an otherwise-good date: run the caller's blur rule.
  const handleBlur = useCallback((e?: React.FocusEvent) => {
    // Focus going to the calendar button is not leaving the field.
    const root = e?.currentTarget.closest('.MuiInputBase-root');
    if (root && e?.relatedTarget instanceof Node && root.contains(e.relatedTarget)) return;
    if (validationError || !validateOnBlur || !internalValue?.isValid()) return;
    const error = validateOnBlur(internalValue);
    if (error) {
      setValidationError(error);
      onError?.(error);
    }
  }, [validationError, validateOnBlur, internalValue, onError]);

  // Closed mid-way (click-away, Escape): the browsed date was never chosen.
  const handleClose = useCallback(() => {
    setIsOpen(false);
    if (isBrowsing.current) {
      isBrowsing.current = false;
      setInternalValue(beforeOpen.current);
    }
  }, []);


  const textFieldProps = useMemo(() => {
    const props: Record<string, unknown> = { 
      fullWidth: true,
      InputProps: {
        readOnly: false, // Enable manual date entry
      }
    };
    // The empty field shows the expected format, not a "Select Date" prompt —
    // the reader sees what to type before they click.
    if (!useCustomStyle) props["placeholder"] = format;
    if (label) props["placeholder"] = label;
    return props;
  }, [useCustomStyle, label, format]);


  return (
    <>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <DesktopDatePicker
          value={inputValue}
          closeOnSelect={true}
          onChange={handleChange}
          format={format}
          views={resolvedViews}
          // Controlled so a change can tell a year / month step from the final
          // pick. Opens where it always did: the caller's `openTo` / first
          // `views` entry, else the day grid (never the year grid by default).
          view={view}
          onViewChange={setView}
          onOpen={handleOpen}
          onAccept={handleAccept}
          referenceDate={value && value.isValid() ? value : undefined}
          onClose={handleClose}
          maxDate={bounds.max}
          minDate={bounds.min}
          disableFuture={disableFuture}
          disablePast={disablePast}
          disabled={disabled}
          // Free typing instead of MUI's one-section-at-a-time editing.
          slots={masked ? { field: MaskedDateField } : undefined}
          // Don't show error icon while typing
          onError={() => {}}
          slotProps={{
            textField: {
              ...textFieldProps,
              error: hasError || !!validationError,
              // helperText: hasError ? errorMessage : undefined,
            },
            field: { 
              clearable: showClearIcon,
              ...(masked && { onTextError: handleTextError, onBlur: handleBlur }),
              // Through `commit`, so a complaint the box was showing is withdrawn (`onError(null)`) too.
              onClear: () => {
                setCleared(true);
                setInternalValue(null);
                commit(null);
              },
            },
            openPickerIcon: { children: <DateRangeIcon /> },
            inputAdornment: {
              position: "start",
            },
            popper: { sx: pickerPopperSx },
            day: markPick,
            monthButton: markPick,
          }}
          sx={useMemo(
            () => pickerFieldSx(hasError || !!validationError, fontSize),
            [hasError, validationError, fontSize]
          )}
        />
      </LocalizationProvider>
      {(hasError || validationError) && (errorMessage || validationError) && (
        <Typography
          sx={{
            ...errorStyle,
            fontSize: "0.75rem",
            lineHeight: 1.50,
            letterSpacing: "0.03333em",
          }}
        >
          {validationError || errorMessage}
        </Typography>
      )}
    </>
  );
}

export default memo(DatePickerField);
