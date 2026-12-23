# custom-text-area

## Purpose
Auto-growing controlled textarea with error text and optional character counter.

## Interface
- `CustomTextArea` default; `CustomTextAreaProps`: `placeholder`, `name`, `value`, `minRow`, `maxRow`, `onChange`, `onBlur`, `onKeyDown`, `isDisabled`, `hasError`, `errorMessage`, `defaultValue`, `disableResize`, `autoFocus`, `ariaLabel`, `maxLength` [custom-textarea.tsx:CustomTextArea]

## Invariants
- `maxRows` defaults to 10 [custom-textarea.tsx:CustomTextArea]
- Falsy `value` renders as empty string [custom-textarea.tsx:CustomTextArea]
- Error text shown only when `hasError`; border turns red [custom-textarea.tsx:StyledTextarea]
- Counter `n/maxLength` renders only when `maxLength` is set, `aria-live="polite"` [custom-textarea.tsx:CustomTextArea]

## Side Effects
- None

## Test command
npm test

## Children
- [./widgets/EGM.md](./widgets/EGM.md)
