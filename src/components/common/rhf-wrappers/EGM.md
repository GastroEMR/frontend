# rhf-wrappers

## Purpose
react-hook-form `Controller` wrappers binding common form fields to RHF state and errors.

## Interface
All generic `<T extends FieldValues>` with `name: Path<T>`, `control: Control<T>` plus the wrapped component's props minus value/onChange/error props [index.ts]:
- `RHFInput` (+ optional `errorMessage`) [RHFInput.tsx:RHFInput]
- `RHFSelect` (+ optional `errorMessage`) [RHFSelect.tsx:RHFSelect]
- `RHFDatePicker` [RHFDatePicker.tsx:RHFDatePicker]
- `RHFDateTimePicker` [RHFDateTimePicker.tsx:RHFDateTimePicker]
- `RHFTextArea` [RHFTextArea.tsx:RHFTextArea]

## Invariants
- Input/Select/TextArea value falls back to `''` when undefined/null [RHFInput.tsx, RHFSelect.tsx, RHFTextArea.tsx]
- Error shown is `fieldState.error.message`, falling back to `errorMessage` prop (Input/Select only) [RHFInput.tsx, RHFSelect.tsx]
- DatePicker stores `'YYYY-MM-DD'` or `''`; a rejected typed date stores the marker `'Invalid Date'` [RHFDatePicker.tsx]
- DateTimePicker stores UTC ISO string, or `''` if empty/invalid [RHFDateTimePicker.tsx]

## Side Effects
None

## Test command
npm test
