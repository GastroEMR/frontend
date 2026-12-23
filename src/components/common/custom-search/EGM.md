# custom-search

## Purpose
Search text box that reports every keystroke to its parent.

## Interface
- `SearchFilter` (default) - props `textData{placeholder,btnTitle?}, onSearch?(value), initialValue?, width? (string or responsive object, default 13rem), hasStartSearchIcon?, startSearchIconOnRight?` [custom-search-filter.tsx:SearchFilter]

## Invariants
- `onSearch` fires on each change, no submit/debounce [custom-search-filter.tsx:handleInputChange]
- Input state is seeded once from `initialValue`; later prop changes are ignored [custom-search-filter.tsx:useState]
- Width set on the outer Grid, capped at `maxWidth: 100%` [custom-search-filter.tsx]
- `btnTitle` is unused [custom-search-filter.tsx:SearchFilterProps]

## Side Effects
None

## Test command
npm test

## Children
- [./widgets/EGM.md](./widgets/EGM.md)
