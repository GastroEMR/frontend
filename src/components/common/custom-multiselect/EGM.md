# custom-multiselect

## Purpose
Checkbox multi-select dropdown over key/value options, with optional search.

## Interface
- Default `CustomMultiSelect({ options: {key,value}[], value: string[], onChange(keys), placeholder, bgWhite?, enableSearch?, fontSize?, hasError?, errorMessage?, disabled?, height? })` [custom-multiselect.tsx:CustomMultiSelect]

## Invariants
- Controlled: selection is the `value` keys, mapped to labels; keys not in `options` are dropped from display [custom-multiselect.tsx:CustomMultiSelect].
- `onChange` emits keys; selection is tracked by label, so duplicate labels collide [custom-multiselect.tsx:handleChange].
- Display: placeholder when empty, the label when one, "N selected" otherwise [custom-multiselect.tsx:renderValue].
- Search filters labels case-insensitively; empty result shows "No results found" [custom-multiselect.tsx].
- Error text renders only when `hasError` [custom-multiselect.tsx].

## Side Effects
None (local search state only).

## Test command
npm test
