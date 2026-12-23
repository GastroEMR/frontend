# pagination

## Purpose
Table paginator: row range text, optional rows-per-page select and page buttons.

## Interface
- `Paginator` (default) - props `page` (0-based), `totalPages, totalRecord, onPageChange(event|null, page0), onRecordsPerPageChange?, defaultSize?=10, rowsPerPageOptions?=[5,10,15,20,50,100], showWhenEmpty?` [pagination.tsx:Paginator]
- `PaginatorProps` [pagination.tsx]
- Style objects `paginatorContainerStyles ... entriesTextStyles` [pagination-styles.ts]

## Invariants
- Hidden when `totalPages === 0` unless `showWhenEmpty` [pagination.tsx:Paginator]
- Page is 0-based in props, 1-based for MUI Pagination [pagination.tsx]
- Changing page size calls `onRecordsPerPageChange` then `onPageChange(null, 0)` [pagination.tsx]
- Current size is added to options if missing [pagination.tsx:options]
- Label "start-end of N Rows" or "0 Rows"; container has `data-no-print` [pagination.tsx]
- Fewer siblings on mobile (<sm) [pagination.tsx:isMobile]

## Side Effects
None

## Test command
npm test
