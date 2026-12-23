# date-picker-field

## Purpose
Date field wrapping MUI X DatePicker with validation, bounds, free-typing mask for numeric formats and inline error text.

## Interface
- `DatePickerField` default (memoized); props `DatePickerProps`: `name`, `value`, `onChange(Dayjs|null)`, `onError(msg|null)`, `validateOnBlur(date)`, `minDate`, `maxDate`, `minDateMessage`, `maxDateMessage`, `disableFuture`, `disablePast`, `hasError`, `errorMessage`, `label`, `bgWhite`, `format`, `disabled`, `showClearIcon`, `views`, `openTo`, `fontSize`, `styles`, `useCustomStyle` [date-picker-field.tsx:DatePickerField]
- `MaskedDateField` default; MUI `field` slot as a masked text box [masked-date-field.tsx]
- `isMaskableFormat`, `maskDate`, `INVALID_DATE`, `dateTextError` [date-mask.ts]
- `pickerBounds({minDate,maxDate,disablePast,disableFuture})` returns `{min,max}` [picker-bounds.ts:pickerBounds]
- `pickerPopperSx`, `pickerDateTimePopperSx`, `pickerFieldSx` [date-picker-styles.ts]

## Invariants
- `onChange` never receives an invalid date or one failing validation; problems go to `onError` (null when resolved) [date-picker-field.tsx:commit]
- Default year range is 120 years back to 10 ahead; `disablePast`/`disableFuture` become real bounds [picker-bounds.ts:pickerBounds]
- Mask applies only to all-numeric formats (MM/DD/YYYY pieces with separators) [date-mask.ts:isMaskableFormat]
- `dateTextError` flags text that is not a complete, strictly parsed date; empty is valid [date-mask.ts:dateTextError]
- Masked field reports text errors via `onTextError`, not `onChange`, so stale messages clear [masked-date-field.tsx:handleChange]
- External value changes rewrite the text; the echoed invalid date while typing does not [masked-date-field.tsx:MaskedDateField]
- Error shown only when `hasError` or validation error and a message exists; validation message wins [date-picker-field.tsx:DatePickerField]

## Side Effects
- Extends dayjs with `customParseFormat` at module load [date-mask.ts, date-picker-field.tsx]
- Calls `onChange`/`onError` callbacks; local validation state only [date-picker-field.tsx:commit]

## Test command
npm test
