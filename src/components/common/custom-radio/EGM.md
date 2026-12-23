# custom-radio

## Purpose
Accessible custom radio with optional label and supporting text, sm/md sizes.

## Interface
- `CustomRadio` (named and default), type `CustomRadioProps { checked, disabled, size, label, supportingText, showText, value, name, onChange(checked, value), className, data-testid }` [custom-radio.tsx:CustomRadio]
- Styled parts `RadioContainer`, `RadioDot`, `CustomFormControlLabel`, `SupportingTextContainer`, `RadioWithTextContainer` [custom-radio-styles.ts]

## Invariants
- Uncontrolled by itself: state is the `checked` prop; click calls `onChange(true, value)` unless disabled [custom-radio.tsx:handleClick].
- Has `role="radio"`, `aria-checked`, `aria-disabled`; tabIndex -1 when disabled [custom-radio.tsx:CustomRadio].
- Space/Enter select; arrow keys move to and click the next enabled radio sharing the same `name` (wraps) [custom-radio.tsx:handleKeyDown].
- Checked styling wins over disabled so a read-only answer stays readable [custom-radio-styles.ts:RadioContainer].
- Without `label` or with `showText=false`, only the circle renders [custom-radio.tsx:CustomRadio].

## Side Effects
- Arrow navigation queries the document for same-group radios and focuses/clicks them [custom-radio.tsx:handleKeyDown].

## Test command
npm test
