# documents-components

## Overview

Components and pure helpers for Settings > Documents: the macros list and create/view/edit drawer, the note templates list, and the building blocks of the note template builder (field catalog, nested row tree with drag/drop and per-row properties, dropdown option chips, and a print-style preview dialog). Data fetching and mutations live in `../../hooks/documents-hooks/*`; the template tree algebra (`place`, `flatten`, `expand`, `move`, ...) is pure and test-covered. [macro-drawer.tsx:MacroDrawer] [note-templates-table.tsx:NoteTemplatesTable] [template-rows.ts:flatten]

## Interface

- `MacroDrawer({open,onClose,editing,mode,existingTitles,saving,onSubmit})` default export; `onSubmit(draft): Promise<void>`. [macro-drawer.tsx:MacroDrawerProps]
- `MacrosTable(props)` default export; props rows/page/totalPages/totalRows/rowsPerPage/query/directionFor/onToggleSort/onPageChange/onRowsPerPageChange/onOpen/onEdit/onDelete. [macros-table.tsx:MacrosTableProps]
- `NoteTemplatesTable(props)` default export; adds loading, onView, onDuplicate, onToggleActive. [note-templates-table.tsx:NoteTemplatesTableProps]
- `TemplateSectionCatalog({groups,isLoading,usedKeys,onAdd})` default export, and `SECTION_DRAG_TYPE`. [template-section-catalog.tsx:TemplateSectionCatalog] [template-section-catalog.tsx:SECTION_DRAG_TYPE]
- `TemplateRowList({rows,target,handlers})` default export, `ROW_DRAG_TYPE`, types `DropSpot`, `RowListHandlers`. [template-row-list.tsx:TemplateRowList] [template-row-list.tsx:ROW_DRAG_TYPE] [template-row-list.tsx:RowListHandlers]
- `TemplateOptionChips({name,options,readOnly,emptyHint,onChange})` default export; style helpers `optionChipSx`, `optionChipTextSx`, `optionChipRemoveSx`, `optionHintSx`. [template-option-chips.tsx:TemplateOptionChips] [template-option-chips-styles.ts:optionChipSx]
- `TemplatePreviewDialog({open,onClose,templateName,rows,fieldByKey})` default export. [template-preview-dialog.tsx:TemplatePreviewDialogProps]
- Tree helpers: `PlacedRow`, `ListTarget`, `place`, `flatten`, `expand`, `insertAt`, `remove`, `move`, `edit`, `allRows`, `putOption`, `optionLines`, `takesOwnOptions`, `choiceStylesFor`, `choiceStyleOf`, `needsOptions`, `rowErrors`, `rowDomId`, `targetKey`, `OPTION_MAX`. [template-rows.ts:place] [template-rows.ts:flatten] [template-rows.ts:expand] [template-rows.ts:move] [template-rows.ts:rowErrors] [template-rows.ts:putOption]

## Invariants

- Macro title trimmed, required, max 120, case-insensitive unique vs other macros; description trimmed, required, max 2000. [macro-drawer.tsx:buildSchema] [macro-drawer.tsx:TITLE_MAX_LENGTH] [macro-drawer.tsx:DESCRIPTION_MAX_LENGTH]
- Macro drawer opens editable when creating or `mode==='edit'`, else read-only; Edit button gated by `settings.manage_macros`; server `name` error maps to `title` field, other errors show at the footer. [macro-drawer.tsx:MacroDrawer] [macro-drawer.tsx:submit]
- Macro row Edit/Delete gated by `settings.manage_macros`; Created By/Created At hidden below sm. [macros-table.tsx:MacrosTable] [macros-table.tsx:HIDDEN_BELOW_SM]
- Note template row actions Edit/Duplicate/Mark active toggle gated by `settings.edit_note_template`; Delete gated by `settings.delete_note_template` and disabled when `row.inUse`. Columns hidden: createdBy below md, plus createdAt/status below sm. [note-templates-table.tsx:NoteTemplatesTable] [note-templates-table.tsx:HIDDEN_BELOW_SM]
- Option chips: blank entry is a no-op, entries max `OPTION_MAX` (255), case-insensitive duplicates rejected; Enter submits, Escape cancels edit. [template-rows.ts:putOption] [template-option-chips.tsx:TemplateOptionChips]
- Groups (1-column or 2-column) can only exist at root: dropping a group into a group/column is refused; flat API format stores group `value` as row count / `columnsValue`; rows whose field left the catalog are dropped on `expand`. [template-rows.ts:insertAt] [template-rows.ts:move] [template-rows.ts:flatten] [template-rows.ts:expand]
- A Custom Drop-down with no options and no catalog list errors with "Enter at least one option."; per-section API errors are mapped by flatten order. [template-rows.ts:needsOptions] [template-rows.ts:rowErrors]
- Choice style: choice_list takes all styles; auto choice header picks exclude multiselect; default to first available. [template-rows.ts:choiceStylesFor] [template-rows.ts:choiceStyleOf]
- Row card: Display name max 255; Move up/down disabled at ends; drag, move and remove only when not read-only; read-only empty non-root lists show "Empty". [template-row-list.tsx:RowCard] [template-row-list.tsx:TemplateRowList]
- Catalog filters by label substring, placed fields sorted first in template order and still re-addable. [template-section-catalog.tsx:TemplateSectionCatalog]
- Preview shows "Nothing to preview yet" with no known rows; falls back to a bare sheet when no default print config; text size converts pt to px (x4/3). [template-preview-dialog.tsx:TemplatePreviewDialog] [template-preview-dialog.tsx:PreviewSection]

## Side Effects

- Network: only `useDefaultPrintConfiguration` (default letterhead for the preview). [template-preview-dialog.tsx:useDefaultPrintConfiguration]
- Macro save is delegated to the page's `onSubmit` promise (hook `documents-use-macros`); the drawer closes on resolve. [macro-drawer.tsx:submit]
- Navigation, toasts, downloads: None. Drag and drop sets `dataTransfer` data under custom MIME types. [template-row-list.tsx:ROW_DRAG_TYPE] [template-section-catalog.tsx:SECTION_DRAG_TYPE]

## Files

| file | role |
|---|---|
| macro-drawer.tsx | Macro create/view/edit drawer and schema |
| macros-table.tsx | Macro list table |
| note-templates-table.tsx | Note template list table |
| template-option-chips-styles.ts | Chip style constants |
| template-option-chips.tsx | Dropdown option chip editor |
| template-preview-dialog.tsx | Print-style template preview |
| template-row-list.tsx | Recursive row list with drag/drop and properties |
| template-rows.ts | Pure tree model helpers |
| template-section-catalog.tsx | Searchable field catalog |
| template-rows.test.ts | Tests (not documented) |

## Verification

`npm test` from frontend/. [template-rows.test.ts]
