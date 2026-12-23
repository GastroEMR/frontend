# choice-group

## Purpose
Responsive option grids for single-choice (radio) and multi-choice (checkbox) questions with shared error display.

## Interface
- `ChoiceOption { code, label }` [choice-group.tsx:ChoiceOption]
- `RadioGroupField({ value: string, onChange(code), options, disabled?, errorMessage?, minColumn?, aria-label? })` [choice-group.tsx:RadioGroupField]
- `CheckboxGroupField({ value: string[], onChange(codes), ..., flow? })` [choice-group.tsx:CheckboxGroupField]
- `OptionGrid` [choice-group.tsx:OptionGrid]

## Invariants
- Radio `value` is '' when none chosen; checkbox toggle adds or removes a code immutably [choice-group.tsx:CheckboxGroupField].
- Default grid is `auto-fit minmax(min(11rem,100%),1fr)`; `flow` uses nowrap flex wrap instead [choice-group.tsx:OptionGrid].
- `errorMessage` renders a `role="alert"` and outlines unchecked controls red [choice-group.tsx:GroupError, erroredGroupSx].

## Side Effects
None

## Test command
npm test
