# custom-auto-complete

## Purpose
Server-driven typeahead pickers (single and multi) that render the caller's search results with paged loading.

## Interface
- `AutoCompleteOption { key, value, favorite?, chip?, disabled? }`, `LOAD_MORE_EDGE = 48`, default `CustomAutoComplete(props: CustomAutoCompleteProps)` [custom-auto-complete.tsx]
- Default `CustomMultiAutoComplete(props: CustomMultiAutoCompleteProps)` with `compact`, `limit {max,message}`, `autoHighlight`, `value: AutoCompleteOption[]` [custom-multi-auto-complete.tsx]

## Invariants
- Client-side filtering is disabled (`filterOptions={x=>x}`); the caller owns the option list [custom-auto-complete.tsx, custom-multi-auto-complete.tsx].
- Single: `value` is a key or ''; `initialOption` stays pinned in the list until options include it [custom-auto-complete.tsx:CustomAutoComplete].
- `onInputChange` fires only for typed input and clear (single), and '' when the box empties (multi) [both files].
- Multi: when `limit.max` is reached, unselected rows are blocked with a tooltip but stay hoverable [custom-multi-auto-complete.tsx:renderOption].
- `onLoadMore` is called near list end or when the list does not scroll [LOAD_MORE_EDGE usage in both].

## Side Effects
None (callbacks only; search is run by the caller).

## Test command
npm test
