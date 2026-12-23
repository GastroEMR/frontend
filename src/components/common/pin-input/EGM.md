# pin-input

## Purpose
Masked one-box-per-digit PIN entry with positional string value, plus the pure digit helpers behind it.

## Interface
- `default PinInput({value, onChange, length=4, errorMessage?, ariaLabel='PIN', autoFocus?, onBlur?, revealable=false})` [pin-input.tsx:PinInput, PinInputProps].
- `pinBox`, `pinDigitsFrom`, `withPinDigit`, `typedPinDigit` [pin-digits.ts].

## Invariants
- Value is positional: a cleared box is a space ("1 34"), so a partially filled PIN is never a valid N-digit string; trailing empties are trimmed and an all-empty PIN is '' [pin-digits.ts:withPinDigit].
- Only digits are accepted; a keystroke keeps the last digit typed; paste is digits-only, capped at `length` [pin-digits.ts:typedPinDigit, pinDigitsFrom].
- Typing advances focus; Backspace in an empty box and ArrowLeft move back; ArrowRight moves forward [pin-input.tsx:handleChange, handleKeyDown].
- Boxes are `type=password` unless revealed; `errorMessage` marks `aria-invalid` and renders a `role="alert"` line [pin-input.tsx:PinInput].
- Caret is forced to the end of the box [pin-input.tsx:PinInput onSelect].

## Side Effects
- Moves DOM focus between boxes; `preventDefault` on paste [pin-input.tsx:focus, handlePaste].

## Test command
npm test
