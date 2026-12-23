# sortable-header

## Purpose
Clickable `DataTable` column header showing a three-state sort glyph.

## Interface
- `default SortableHeader({label, direction, onToggle})`, `SortableHeaderProps`, `SortDirection = 'asc'|'desc'` [sortable-header.tsx].

## Invariants
- `direction` is null for unsorted: shows the neutral unfold icon; asc/desc show up/down arrows in primary colour [sortable-header.tsx:SortableHeader].
- aria-label reads "Sort by {label}, currently {asc|desc|unsorted}" [sortable-header.tsx:SortableHeader].
- Stateless: the parent owns sort state and `onToggle` [sortable-header.tsx].

## Side Effects
None.

## Test command
npm test
