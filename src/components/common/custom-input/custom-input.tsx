import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import ArrowDropDown from "@mui/icons-material/ArrowDropDown";
import ArrowDropUp from "@mui/icons-material/ArrowDropUp";
import Search from "@mui/icons-material/Search";
import { Box, IconButton, Typography, InputAdornment } from "@mui/material";
import { type ChangeEvent, useState } from "react";
import { customInputStyles, errorStyle } from "./custom-input-styles";
import { formatPhoneNumber, formatSSN, formatZipCode, maskSSN } from "../../../lib/formatters";
import { INPUT_MASKS, type InputMask } from "../../../lib/input-masks";
import { palette } from '../../../theme/palette';


interface CustomInputProps {
  placeholder: string;
  name: string;
  value: string | number | undefined;
  isNumeric?: boolean;
  isDecimal?: boolean;
  /** With `isDecimal`: the most digits after the point; typing past it is refused, as a money field's cents are. */
  maxDecimals?: number;
  /** With `isDecimal`: keep a typed/pasted minus sign so validation can reject it, instead of silently dropping it. */
  allowNegative?: boolean;
  hasError?: boolean;
  errorMessage?: string | undefined;
  isPassword?: boolean;
  isEmail?: boolean;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  disableField?: boolean;
  bgWhite?: boolean;
  maxLength?: number;
  multiline?: boolean;
  rows?: number;
  hasStartSearchIcon?: boolean;
  startSearchIconOnRight?: boolean;
  onClickNotify?: () => void;
  hasOpenListArrow?: boolean;
  required?: boolean;
  maxValue?: number;
  icon?: React.ReactNode;
  format?: string;
  phone?: boolean;
  /** Fires when the field loses focus — what lets a form validate on blur (`mode: 'onTouched'`). */
  onBlur?: () => void;
  zipCode?: boolean;
  ssn?: boolean;
  /**
   * Restricts what the field accepts as it is typed — see `lib/input-masks`.
   *
   * For the shapes with a vocabulary rather than a format. `phone`, `ssn`
   * and `zipCode` above are the ones that rewrite the value into a shape;
   * these only decide which characters belong.
   */
  mask?: InputMask;
  InputProps?: {
    startAdornment?: React.ReactNode;
    endAdornment?: React.ReactNode;
  };
  autoComplete?: string;
  /** Accessible name, for an input whose label lives in a column header. */
  ariaLabel?: string;
}


export default function CustomInput(props: CustomInputProps) {
  const {
    bgWhite,
    onClickNotify,
    maxLength,
    hasStartSearchIcon,
    startSearchIconOnRight,
    hasOpenListArrow,
    required = false,
    icon,
    InputProps
  } = props;

  const [showPassword, setShowPassword] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  // Single source of truth: derive the displayed value from props.value on
  // every render. Masked types (phone/ssn/zip) format for display while the
  // parent holds the underlying value. There is deliberately NO local mirror
  // state synced by an effect — that dual source of truth raced with fast
  // typing (dropping characters) and could loop ("Maximum update depth
  // exceeded"). The component is now purely controlled.
  const raw = props.value ?? "";
  // SSN is PII: masked (last-4 only) unless the field is focused for editing.
  // No reveal toggle. Other masked types just format for display.
  const revealSsn = isFocused;
  const displayValue = props.phone
    ? formatPhoneNumber(String(raw))
    : props.ssn
      ? revealSsn
        ? formatSSN(String(raw))
        : maskSSN(String(raw))
      : props.zipCode
        ? formatZipCode(String(raw))
        : raw;


  const handleClickShowPassword = () => {
    setShowPassword(!showPassword);
  };


  const handleClickArrow = () => {
    if (onClickNotify) {
      onClickNotify();
    }
  };


  const handleMouseDownPassword = (
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    event.preventDefault();
  };


  const emit = (e: ChangeEvent<HTMLInputElement>, value: string) =>
    props.onChange({ ...e, target: { ...e.target, value } });

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value;
    const maxValue = props.maxValue;

    // Trim extra decimals rather than refusing the change, so a pasted 12.345 becomes 12.34 just as typing does.
    if (props.isDecimal && props.maxDecimals !== undefined) {
      const [whole, frac] = value.split('.');
      if (frac !== undefined && frac.length > props.maxDecimals)
        value = props.maxDecimals === 0 ? whole : `${whole}.${frac.slice(0, props.maxDecimals)}`;
    }
    if (props.phone) {
      // Store clean digits (max 10); the field re-renders masked off props.value.
      emit(e, value.replace(/\D/g, "").slice(0, 10));
      return;
    }
    if (props.ssn) {
      // Store clean digits (max 9), no dashes.
      emit(e, value.replace(/\D/g, "").slice(0, 9));
      return;
    }
    if (props.zipCode) {
      // Store the masked ZIP (with dash) to match the persisted shape.
      emit(e, formatZipCode(value));
      return;
    }
    if (props.format === "phone") {
      emit(e, formatPhoneNumber(value));
      return;
    }
    if (props.mask) {
      emit(e, INPUT_MASKS[props.mask](value));
      return;
    }
    if (props.isNumeric && maxValue !== undefined) {
      const numericValue = props.isDecimal ? parseFloat(value) : parseInt(value, 10);
      if (value !== "" && !(numericValue <= maxValue)) return; // reject over-max
      emit(e, value);
      return;
    }
    emit(e, value);
  };


  const rootStyles = {
    ...customInputStyles.textFieldRoot,
    ...(props.hasError && customInputStyles.textFieldError),
    ...(props.disableField && customInputStyles.textFieldDisabled),
    background: bgWhite ? "white" : customInputStyles.textFieldRoot.background,
  };

  // Determine if we should show start adornment
  const showStartAdornment = InputProps?.startAdornment || icon || (hasStartSearchIcon && !startSearchIconOnRight);

  // Determine if we should show end adornment
  const showEndAdornment = InputProps?.endAdornment || props.isPassword || hasOpenListArrow || (hasStartSearchIcon && startSearchIconOnRight);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column' }}>
      <Box sx={rootStyles}>
        {/* Start Adornment - Priority: InputProps > icon > search icon */}
        {/* Start Adornment - Priority: InputProps > icon > search icon */}
        {showStartAdornment && (
          <InputAdornment
            position="start"
            sx={{
              marginRight: InputProps?.startAdornment ? '-4px' : '0px', // Reduce gap only for custom adornments
              color: InputProps?.startAdornment ? palette.text.primary : 'inherit', // Darker color for custom adornments
              '& .MuiTypography-root': {
                color: InputProps?.startAdornment ? palette.text.primary : 'inherit',
                fontWeight: InputProps?.startAdornment ? 500 : 'normal',
              }
            }}
          >
            {InputProps?.startAdornment || icon || (
              <Search
                sx={{
                  width: 18,
                  height: 18,
                  color: palette.text.secondary // Neutral/60
                }}
              />
            )}
          </InputAdornment>
        )}


        {/* Input Field */}
        {props.multiline ? (
          <Box
            component="textarea"
            name={props.name}
            placeholder={props.placeholder}
            value={displayValue}
            onChange={(e: ChangeEvent<HTMLTextAreaElement>) => handleInputChange(e as unknown as ChangeEvent<HTMLInputElement>)}
            disabled={props.disableField}
            required={required}
            maxLength={maxLength}
            rows={props.rows}
            sx={{
              ...customInputStyles.textFieldInput,
              resize: 'vertical',
              minHeight: props.rows ? `${props.rows * 1.5}em` : '60px',
            }}
            onFocus={() => setIsFocused(true)}
            onBlur={() => { setIsFocused(false); props.onBlur?.(); }}
            onInput={
              props.isDecimal
                ? (e: React.FormEvent<HTMLTextAreaElement>) => {
                  (e.target as HTMLTextAreaElement).value = (e.target as HTMLTextAreaElement).value.replace(props.allowNegative ? /[^0-9.-]/g : /[^0-9.]/g, "");
                }
                : props.isNumeric
                  ? (e: React.FormEvent<HTMLTextAreaElement>) => {
                    (e.target as HTMLTextAreaElement).value = (e.target as HTMLTextAreaElement).value.replace(/[^0-9]/g, "");
                  }
                  : undefined
            }
          />
        ) : (
          <Box
            component="input"
            name={props.name}
            aria-label={props.ariaLabel}
            type={showPassword ? "text" : props.isPassword ? "password" : props.isEmail ? "email" : "text"}
            placeholder={props.placeholder}
            value={displayValue}
            onChange={handleInputChange}
            disabled={props.disableField}
            required={required}
            maxLength={props.phone ? 14 : props.ssn ? 11 : maxLength} // 14 chars for (XXX) XXX-XXXX format, 11 for XXX-XX-XXXX
            inputMode={
              props.phone ? "tel"
                : props.isDecimal ? "decimal"
                : props.ssn || props.zipCode || props.isNumeric ? "numeric"
                : props.isEmail ? "email"
                : "text"
            }
            sx={customInputStyles.textFieldInput}
            onFocus={() => setIsFocused(true)}
            onBlur={() => { setIsFocused(false); props.onBlur?.(); }}
            autoComplete={props.autoComplete ?? "new"} // ✅ Prevents Chrome autofill blue expansion
            onInput={
              props.isDecimal
                ? (e: React.FormEvent<HTMLInputElement>) => {
                    (e.target as HTMLInputElement).value = (e.target as HTMLInputElement).value.replace(props.allowNegative ? /[^0-9.-]/g : /[^0-9.]/g, "");
                  }
                : props.isNumeric
                  ? (e: React.FormEvent<HTMLInputElement>) => {
                      (e.target as HTMLInputElement).value = (e.target as HTMLInputElement).value.replace(/[^0-9]/g, "");
                    }
                  : undefined
            }
          />
        )}

        {/* End Adornment - Priority: Password toggle > Arrow > InputProps > Search icon */}
        {showEndAdornment && (
          <>
            {/* Password reveal toggle (SSN has none: masked when blurred, shown while editing) */}
            {props.isPassword && (
              <IconButton
                onClick={handleClickShowPassword}
                onMouseDown={handleMouseDownPassword}
                sx={customInputStyles.iconStyle}
                size="small"
                aria-label={showPassword ? 'Hide value' : 'Reveal value'}
              >
                {showPassword ? <Visibility /> : <VisibilityOff />}
              </IconButton>
            )}

            {/* Arrow Dropdown */}
            {hasOpenListArrow && (
              <IconButton
                onClick={handleClickArrow}
                sx={customInputStyles.iconStyle}
                size="small"
              >
                {showPassword ? <ArrowDropUp /> : <ArrowDropDown />}
              </IconButton>
            )}

            {/* InputProps End Adornment */}
            {InputProps?.endAdornment && !props.isPassword && !hasOpenListArrow && (
              <InputAdornment position="end">
                {InputProps.endAdornment}
              </InputAdornment>
            )}

            {/* End Search Icon */}
            {hasStartSearchIcon && startSearchIconOnRight && !InputProps?.endAdornment && (
              <InputAdornment position="end">
                <Search
                  sx={{
                    width: 18,
                    height: 18,
                    color: palette.text.secondary // Neutral/60
                  }}
                />
              </InputAdornment>
            )}
          </>
        )}
      </Box>


      {/* Error message — only rendered when there's one, so an inactive field
          reserves no extra space (keeps toolbars/rows aligned everywhere), and a
          field flagged without a sentence is just outlined. */}
      {props.hasError && props.errorMessage && (
        <Typography
          role="alert"
          sx={{
            ...errorStyle,
            fontSize: "0.75rem",
            lineHeight: 1.66,
            letterSpacing: "0.03333em",
          }}
        >
          {props.errorMessage}
        </Typography>
      )}
    </Box>
  );
}
