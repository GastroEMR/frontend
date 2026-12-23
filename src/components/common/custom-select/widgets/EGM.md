# custom-select/widgets

## Purpose
Style objects for `CustomSelect`.

## Interface
- `selectInputStyle` MUI sx for the Select (border, hover, focus, disabled, error states) [custom-select-widgets.tsx:selectInputStyle]
- `customSelectStyles` with an empty `headerLabel` class hook [custom-select-widgets.tsx:customSelectStyles]

## Invariants
- Border matches CustomInput (6px radius, min height 40px); MUI's notched outline is suppressed [custom-select-widgets.tsx:selectInputStyle]
- Colors come from `theme/palette` only [custom-select-widgets.tsx]

## Side Effects
- None

## Test command
npm test
