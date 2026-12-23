# custom-select

## Purpose
Single-select dropdown keyed by item value, with optional search, status pills, custom item children and inline error.

## Interface
- `CustomSelect` default; props: `placeholder`, `name`, `value`, `items[{value,label,disabled?,child?}]`, `onChange(SelectChangeEvent)`, `ariaLabel`, `onOpen`, `hasError`, `errorMessage`, `isDisabled`, `bgWhite`, `enableDeselect`, `statusPillMode`, `showSelectedChild`, `searchable`, `searchPlaceholder`, `noResultsText`, `onSearchChange`, `height`, `fontSize`, `menuProps` [custom-select.tsx:CustomSelect]

## Invariants
- `value` and `onChange` use item `value`; MUI is driven by label internally and `handleValue` maps the label back to the value (empty string if none) [custom-select.tsx:handleValue]
- "None" deselect row shows by default (off in `statusPillMode`) and hides while searching [custom-select.tsx:CustomSelect]
- Search box is on by default (off for `statusPillMode`; `searchable={false}` opts out) [custom-select.tsx:CustomSelect]
- Search filters by case-insensitive label substring and clears on close [custom-select.tsx:CustomSelect]
- Inside a Drawer/Dialog the menu gets zIndex 1600 [custom-select.tsx:CustomSelect]
- Status pill colors exist only for known status keys (UNDER_REVIEW, COMPLETED, REJECTED, DRAFT, DOCS_PENDING, ONBOARDING_IN_PROGRESS, REQUESTED); others render plain [custom-select.tsx:STATUS_STYLES]
- Error text shown only when `hasError` [custom-select.tsx:CustomSelect]
- Labels must be unique, since selection matches on label [custom-select.tsx:handleValue]

## Side Effects
- `onChange` mutates `e.target.value` to the item value before forwarding [custom-select.tsx:handleValue]
- Reads the DOM once on mount to detect a Drawer/Dialog ancestor [custom-select.tsx:CustomSelect]

## Test command
npm test

## Children
- [./widgets/EGM.md](./widgets/EGM.md)
