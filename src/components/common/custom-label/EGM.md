# custom-label

## Purpose
Form field label with optional red required asterisk.

## Interface
- Default memoized `CustomLabel({ label: string | ReactNode, isRequired?, style? })` [custom-label.tsx:CustomLabel]
- `customLabelStyles` [custom-label-styles.tsx]

## Invariants
- Asterisk renders only when `isRequired` [custom-label.tsx:CustomLabel].
- Wrapper has `mb: 1`; `style` is spread over it [custom-label.tsx:CustomLabel].

## Side Effects
None

## Test command
npm test
