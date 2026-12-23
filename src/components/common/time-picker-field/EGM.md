# time-picker-field

## Purpose
MUI TimePicker styled like `CustomInput`; exchanges time as a 24-hour "HH:mm" string.

## Interface
- `default TimePickerField({value, onChange(value: string), width?, hasError?, errorMessage?, disabled?, fontSize='16px', showClearIcon=true})` [time-picker-field.tsx:TimePickerField, TimePickerFieldProps].

## Invariants
- Value in and out is "HH:mm" or "" (cleared); partial/invalid input emits "" [time-picker-field.tsx:handleTimeChange].
- Internal mirror re-syncs whenever the `value` prop changes [time-picker-field.tsx:TimePickerField].
- A format error from the picker (`invalidDate`) shows `msg.timeFormat` ahead of the form's `errorMessage` and turns the field red [time-picker-field.tsx:TimePickerField].
- Display format is `TIME_FORMAT`; value is parsed against a fixed date (2023-01-01) [time-picker-field.tsx:timePickerValue].
- Popper portal is disabled when a `.MuiDrawer-root` exists at mount [time-picker-field.tsx:isInsideDrawer].
- An error line is always rendered (empty string when no error) to reserve height [time-picker-field.tsx].

## Side Effects
- Reads `document.querySelector` once at mount [time-picker-field.tsx:isInsideDrawer].
- Calls `onChange` on every valid change or clear.

## Test command
npm test
