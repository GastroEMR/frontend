# common-table

## Purpose
Shared generic table (`DataTable`) with loading skeletons, empty/error states, pinned action column, optional expansion, row cap and footer.

## Interface
- `DataTable<T>` (default export of data-table.tsx; re-exported as default and `DataTable`) - props `columns, rows, getRowKey, loading, skeletonRows, minWidth, ariaLabel, tableHead, tableSx, searched, filtered, error, onRowClick, rowSx, renderExpanded, expandedCellSx, tableLayout, fillHeight, footer, footerWhenEmpty, footerSx, header, maxRows` [data-table.tsx:DataTable]
- `DataTableColumn<T>` - `id, label, width, align, component, scope, render(row,index), cellSx, pinned, headSx` [data-table.tsx:DataTableColumn]
- `ACTIONS_COLUMN_WIDTH` = 68 [data-table.tsx:ACTIONS_COLUMN_WIDTH]
- `Clip({text,maxWidth=220})` - one-line ellipsis with tooltip only when cut [clip.tsx:Clip]
- `pickEmpty({searched,filtered,error})` - chooses empty-state props (internal; not exported from index) [empty-state.ts:pickEmpty]
- Style exports re-exported from ./widgets [index.ts]

## Invariants
- Empty-state precedence: error > filtered > searched > empty [empty-state.ts:pickEmpty]
- Columns with id `action`/`actions` are pinned right by default and marked `data-no-print`; `pinned` overrides [data-table.tsx:isPinned, noPrint]
- Header is sticky when `fillHeight` or `maxRows` is set [data-table.tsx:DataTable]
- Percent widths are rescaled to fill 100% minus px columns [data-table.tsx:DataTable]
- Footer renders only if loading, rows exist, or `footerWhenEmpty` [data-table.tsx:DataTable]
- Row `onClick` and pointer cursor only when `onRowClick` given [data-table.tsx:DataTable]

## Side Effects
- `useLayoutEffect` measures DOM row offset to set the `maxRows` height cap [data-table.tsx:DataTable]
- Hover handler writes `title` on cut cells [data-table.tsx:showClippedValue]; Clip sets state on mouseenter [clip.tsx:Clip]

## Test command
npm test

## Children
- [./widgets/EGM.md](./widgets/EGM.md)
