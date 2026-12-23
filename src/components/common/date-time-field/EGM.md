# date-time-field

## Purpose
Single date+time picker (MUI DesktopDateTimePicker, dayjs) sharing `DatePickerField` chrome; validation left to the form's zod schema.

## Interface
- `default memo(DateTimeField)` with `DateTimeFieldProps`: `value` (Dayjs|null), `onChange(Dayjs|null)`, `hasError`, `errorMessage`, `disableFuture`, `minDateTime`, `maxDateTime`, `disabled`, `showClearIcon`=true, `label` (placeholder, defaults to `DATETIME_FORMAT`), `fontSize`='16px' [date-time-field.tsx:DateTimeField, DateTimeFieldProps].

## Invariants
- While `value` is null but the last picked draft is an invalid (partially cleared) date, the draft is shown so clearing one section does not wipe all sections [date-time-field.tsx:shown, handleChange].
- Bounds come from `pickerBounds` (min/max/disableFuture) [date-time-field.tsx:bounds].
- Picker's own `onError` is suppressed; error text renders only when `hasError && errorMessage` [date-time-field.tsx].
- Clear button calls `handleChange(null)` [date-time-field.tsx].

## Side Effects
None beyond calling `onChange`.

## Test command
npm test
