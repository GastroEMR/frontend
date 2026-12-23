# list-page

## Purpose
Shared layout tokens and small pieces for list pages: toolbar, table region, filter popover, empty state, print sheet.

## Interface
- Default `FilterGroup({ title, children })` [filter-group.tsx:FilterGroup]
- Default `ListEmptyState({ icon, title, text })`, type `ListEmptyStateProps` [list-empty-state.tsx:ListEmptyState]
- Sx tokens: `listPageSx`, `listToolbarSx`, `listToolbarActionsSx`, `listTableRegionSx`, `listFilterPopoverPaperSx`, `actionMenuPaperSx`, `listFilterPanelBodySx`, `filterGroupSx`, `filterGroupTitleSx`, `listFilterPanelFooterSx`, `listEmptyStateSx`, `listEmptyTitleSx`, `listEmptyTextSx`, `printSheetSx`, `printTableSx` [list-page-styles.ts]

## Invariants
- `listTableRegionSx` keeps `minWidth: 0` so the table scrolls inside its frame, not the page [list-page-styles.ts:listTableRegionSx].
- `printSheetSx` is `display: none` on screen and `block` only under `@media print` [list-page-styles.ts:printSheetSx].
- Print table rows avoid page breaks and the header repeats [list-page-styles.ts:printTableSx].

## Side Effects
None

## Test command
npm test
