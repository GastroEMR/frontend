# custom-checkbox

## Purpose
Styled checkbox (checked, indeterminate, disabled) with optional label and supporting text.

## Interface
- `CustomCheckbox` (named and default) with props `CustomCheckboxProps`: `checked`, `indeterminate`, `disabled`, `size` ('sm'|'md'), `label`, `supportingText`, `showText`, `onChange(checked)`, `data-testid`, `aria-label` [custom-checkbox.tsx:CustomCheckbox]
- Styled parts `CheckboxContainer`, `CheckIcon`, `MinusIcon`, `CustomFormControlLabel`, `SupportingTextContainer`, `CheckboxWithTextContainer` [custom-checkbox-styles.ts]

## Invariants
- Controlled only: `onChange(!checked)` fires on click, Space or Enter; never when disabled [custom-checkbox.tsx:handleClick]
- `indeterminate` renders as checked with `aria-checked="mixed"` [custom-checkbox.tsx:CustomCheckbox]
- Disabled: `tabIndex=-1`, `aria-disabled` [custom-checkbox.tsx:CustomCheckbox]
- Bare box is returned when `showText` is false or no `label` [custom-checkbox.tsx:CustomCheckbox]
- Label click toggles, but clicks inside the box itself are not double-counted [custom-checkbox.tsx:handleLabelClick]
- Defaults: `size='sm'`, `showText=true` [custom-checkbox.tsx:CustomCheckbox]

## Side Effects
- None

## Test command
npm test
