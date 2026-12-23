import { TextField } from '@mui/material';
import { useClearableField, useSplitFieldProps } from '@mui/x-date-pickers/hooks';
import dayjs from '../../../lib/dayjs';
import { useState, type ChangeEvent } from 'react';
import { dateTextError, maskDate } from './date-mask';

/**
 * The `field` slot for `DatePickerField`: a plain text box the user types a
 * date into (see `date-mask.ts` for why). Hands the picker an invalid date
 * while the text is incomplete, exactly as MUI's own field does.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- MUI's field-slot props are a deep generic union; this reads a handful of them.
const MaskedDateField = (props: any) => {
  const { slots, slotProps, InputProps, inputProps, clearable, onClear, onTextError, ...other } = props;
  const { forwardedProps, internalProps } = useSplitFieldProps(other, 'date');
  const { value, onChange, format, disabled, readOnly } = internalProps;

  const [text, setText] = useState(() => (value?.isValid() ? value.format(format) : ''));
  const [prevValue, setPrevValue] = useState(value);
  // A calendar pick, a clear or a form reset rewrites the box; the invalid
  // date echoed back while typing does not (it would wipe the half-typed text).
  if (value !== prevValue) {
    setPrevValue(value);
    if (!value) setText('');
    else if (value.isValid() && !value.isSame(dayjs(text, format, true), 'day')) {
      setText(value.format(format));
    }
  }

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    // Deleting a separator would just re-add it; drop the digit before it too.
    const raw = e.target.value;
    const next = raw.length < text.length && !/\d$/.test(text) ? maskDate(raw.slice(0, -1), format) : maskDate(raw, format);
    setText(next);
    // Reported here, not through `onChange`: MUI treats every invalid date as
    // equal and skips the call, which would leave a stale message showing.
    onTextError?.(dateTextError(next, format));
    onChange(next ? dayjs(next, format, true) : null, { validationError: null });
  };

  const { InputProps: clearableInputProps, ...fieldProps } = useClearableField({
    ...forwardedProps,
    InputProps,
    clearable: clearable && !!text,
    onClear: (e: React.MouseEvent) => {
      setText('');
      onTextError?.(null);
      onClear?.(e);
    },
    slots,
    slotProps,
  });
  const textField = slotProps?.textField ?? {};

  return (
    <TextField
      {...fieldProps}
      {...textField}
      disabled={disabled}
      value={text}
      onChange={handleChange}
      placeholder={textField.placeholder ?? format}
      InputProps={{ ...textField.InputProps, ...clearableInputProps, readOnly }}
      inputProps={{ ...inputProps, inputMode: 'numeric', autoComplete: 'off' }}
    />
  );
};

export default MaskedDateField;
