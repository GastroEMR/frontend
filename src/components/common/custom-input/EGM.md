# custom-input

## Purpose
Controlled text/number/password/email/textarea input with built-in masks (phone, SSN, zip), adornments and inline error text.

## Interface
- `CustomInput(props)` default; required `placeholder`, `name`, `value`, `onChange`. Optional: `isNumeric`, `isDecimal`, `maxDecimals`, `allowNegative`, `maxValue`, `hasError`, `errorMessage`, `isPassword`, `isEmail`, `disableField`, `bgWhite`, `maxLength`, `multiline`, `rows`, `hasStartSearchIcon`, `startSearchIconOnRight`, `hasOpenListArrow`, `onClickNotify`, `required`, `icon`, `format`, `phone`, `zipCode`, `ssn`, `mask`, `InputProps{start,endAdornment}`, `onBlur`, `autoComplete`, `ariaLabel` [custom-input.tsx:CustomInput]
- Style objects `customInputStyles`, `errorStyle` [custom-input-styles.ts]

## Invariants
- `onChange` receives a synthetic event whose `target.value` is the cleaned value (phone: 10 digits, SSN: 9 digits, zip formatted, `mask` via `INPUT_MASKS`) [custom-input.tsx:handleInputChange]
- Decimal fields truncate to `maxDecimals` [custom-input.tsx:handleInputChange]
- With `isNumeric` + `maxValue`, a value over max is rejected (no emit) [custom-input.tsx:handleInputChange]
- SSN displays masked when blurred, formatted while focused; no reveal toggle [custom-input.tsx:CustomInput]
- Error text renders only when `hasError && errorMessage`, with `role="alert"` [custom-input.tsx:CustomInput]
- Start adornment priority: `InputProps.startAdornment` > `icon` > search icon [custom-input.tsx:CustomInput]
- `autoComplete` defaults to "new" [custom-input.tsx:CustomInput]
- `ariaLabel` applied only to the single-line input, not the textarea [custom-input.tsx:CustomInput]

## Side Effects
- `onInput` mutates the DOM value to strip non-numeric characters for numeric/decimal fields [custom-input.tsx:CustomInput]
- Local state only (password reveal, focus) [custom-input.tsx:CustomInput]

## Test command
npm test
