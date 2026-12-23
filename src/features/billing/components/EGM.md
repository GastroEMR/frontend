# billing/components

Shared billing cells, formatting, table and toolbar, plus domain subdirectories. Verify: `npm test`.

## Children

- [./ar-management/EGM.md], [./appeals/EGM.md], [./cancelled-appointments/EGM.md], [./claims/EGM.md] (with [./claims/paper-claim/EGM.md]), [./invoice/EGM.md], [./patient-collection/EGM.md], [./payments/EGM.md], [./remits/EGM.md], [./test-payment/EGM.md], [./unbilled-encounters/EGM.md].

## Interface

- Cells: [billing-cells.tsx:SummaryCard], [billing-cells.tsx:StackCell], [billing-cells.tsx:DateCell], [billing-cells.tsx:LinkText], [billing-cells.tsx:PatientCell], [billing-cells.tsx:ProviderCell], [billing-cells.tsx:DotLabel], [billing-cells.tsx:AppointmentTypeCell], [billing-cells.tsx:ClippedText], [billing-cells.tsx:StatusChip], [billing-cells.tsx:CareTypeCell], [billing-cells.tsx:MenuIcon], [billing-cells.tsx:BillingActionMenu], [billing-cells.tsx:RowActions], [billing-cells.tsx:PolicyChips], types [billing-cells.tsx:BillingPatient, BillingProvider, BillingAppointmentType].
- Format/helpers: [billing-format.ts:money], [billing-format.ts:DASH], [billing-format.ts:isMoney], [billing-format.ts:apiMessage], [billing-format.ts:runWrite], [billing-format.ts:asStrings], [billing-format.ts:toBillingPatient], [billing-format.ts:csvParam], [billing-format.ts:oneParam], [billing-format.ts:passesFilters], [billing-format.ts:isFiltered], [billing-format.ts:viewFromParams], [billing-format.ts:applyView], [billing-format.ts:ListView], [billing-format.ts:matchesSearch], [billing-format.ts:optionsOf], [billing-format.ts:statusChips], [billing-format.ts:usableItems], [billing-format.ts:secondaryTextSx, numericCellSx, linkTextSx], type [billing-format.ts:BillingFilters].
- Table: [billing-table.tsx:BillingTable] (default), [billing-table.tsx:BillingTableHeader], types [billing-table.tsx:BillingSelection, BillingPaging].
- Toolbar: [billing-toolbar.tsx:BillingToolbar] (default), [billing-toolbar.tsx:BillingSearch], [billing-toolbar.tsx:BulkButton], [billing-toolbar.tsx:BillingFilterButton], type [billing-toolbar.tsx:FilterSpec].
- Tab contract: [billing-tab-props.ts:BillingTabProps] implemented by every tab component.

## Invariants

- Filter values reach the API only through [billing-format.ts:csvParam] / [billing-format.ts:oneParam].
- Paging shape is [billing-table.tsx:BillingPaging], produced by [../hooks/use-server-paging.ts:useServerPaging].
- Several symbols are public via [../index.ts]; keep their names stable.

## Side Effects

- None (presentational and pure helpers); `runWrite` wraps mutation calls [billing-format.ts:runWrite].
