# master-components

## Overview

Presentational building blocks for the Settings "Master" data screens (ICD-10 codes, CPT procedures, payers, clinicians, pharmacies, instruments, recall types, and CSV import history). Each master has a paginated table component (server-driven search, sort, status/favourite filters via hooks in `../../hooks/master-hooks`), a read-only view drawer, and (except imports) an add/edit drawer paired with a zod schema file. The directory also holds the instrument repair-history drawer, the CSV upload drawer with its import guide, shared status/favourite widgets, and the CPT payer-rate row editor. Page components own the mutations and confirmations; these components receive callbacks and hook results.

## Interface

- Tables (default exports, props `search`, `statusFilter`, `onView`, `onEdit`, `onToggleStatus`, `onToggleFavorite`, `onDelete`, optional `favoritesOnly=false`, `pendingStatusId=null`):
  - [master-icd-table.tsx:MasterIcdTable] (rows `Code`, `MasterIcdTableProps`)
  - [master-cpt-table.tsx:MasterCptTable] (rows `Code`, `MasterCptTableProps`)
  - [master-payer-table.tsx:MasterPayerTable] (`MasterPayerTableProps`)
  - [master-clinician-table.tsx:MasterClinicianTable] (`MasterClinicianTableProps`)
  - [master-pharmacy-table.tsx:MasterPharmacyTable] (`MasterPharmacyTableProps`)
  - [master-recall-table.tsx:MasterRecallTable] (`MasterRecallTableProps`)
  - [master-instrument-table.tsx:MasterInstrumentTable] (adds required `onOpenRepairs`, `MasterInstrumentTableProps`)
  - [master-data-import-table.tsx:MasterDataImportTable] (props `search`, `entityFilter`, `statusFilter`, `onView`; no edit/toggle/delete, `MasterDataImportTableProps`)
- View drawers (default exports, props `<entity> | null` and `onClose`; `null` closes): [view-code-drawer-master.tsx:ViewCodeDrawerMaster], [view-payer-drawer-master.tsx:ViewPayerDrawerMaster], [view-clinician-drawer-master.tsx:ViewClinicianDrawerMaster], [view-pharmacy-drawer-master.tsx:ViewPharmacyDrawerMaster], [view-recall-type-drawer-master.tsx:ViewRecallTypeDrawerMaster], [view-instrument-drawer-master.tsx:ViewInstrumentDrawerMaster] (extra `onOpenRepairs`), [view-import-drawer-master.tsx:ViewImportDrawerMaster] (prop `batch`).
- Add/edit drawers (default exports, props `open`, `onClose`, `onSubmit`, `initialValues`; edit mode when `initialValues` is non-null):
  - [add-icd10-code-drawer-master.tsx:AddIcd10CodeDrawerMaster] (`onSubmit` returns Promise)
  - [add-cpt-code-drawer-master.tsx:AddCptCodeDrawerMaster] (`onSubmit` returns Promise, `initialValues` is `Partial`)
  - [add-payer-drawer-master.tsx:AddPayerDrawerMaster] (`isSaving`)
  - [add-clinician-drawer-master.tsx:AddClinicianDrawerMaster] (`isSaving`)
  - [add-pharmacy-drawer-master.tsx:AddPharmacyDrawerMaster] (`isSaving`)
  - [add-instrument-drawer-master.tsx:AddInstrumentDrawerMaster] (`isSaving`, required `existingSerials`)
  - [add-recall-type-drawer-master.tsx:AddRecallTypeDrawerMaster] (`isSaving`, required `existingNames`)
  - Each re-exports its values type: [add-icd10-code-drawer-master.tsx:AddIcdCodeValues], [add-cpt-code-drawer-master.tsx:AddCptCodeValues], [add-payer-drawer-master.tsx:AddPayerValues], [add-clinician-drawer-master.tsx:AddClinicianValues], [add-pharmacy-drawer-master.tsx:AddPharmacyValues], [add-instrument-drawer-master.tsx:AddInstrumentValues], [add-recall-type-drawer-master.tsx:AddRecallTypeValues].
- [repair-history-drawer-master.tsx:RepairHistoryDrawerMaster] (props `instrument`, `onClose`, `onAddRepair(instrumentId, values)`, `onDeleteRepair(instrumentId, repairId)`, `isSaving`); type [repair-history-drawer-master.tsx:AddRepairValues].
- [upload-data-drawer-master.tsx:UploadDataDrawerMaster] (props `open`, `onClose`, `onSubmit: Promise`, `initialEntity`, `fieldErrors`, `formError`); type [upload-data-drawer-master.tsx:UploadDataValues].
- [master-import-guide.tsx:MasterImportGuide] (prop `guide: ImportEntityGuide`); [download-import-errors-button.tsx:DownloadImportErrorsButton] (prop `batch: ImportBatch`).
- [master-status-chip.tsx:StatusChip] (prop `status`), types [master-status-chip.tsx:MasterChipStatus], [master-status-chip.tsx:StatusChipProps].
- Favourite helpers: [master-favorite.tsx:FavoriteToggle] (`isFavorite`, `onToggle`), [master-favorite-menu.tsx:favoriteMenuItem], [master-favorite-menu.tsx:favoriteColumn].
- [payer-rate-rows.tsx:PayerRateRows] (props `control`, `setValue` of `AddCptCodeValues`); styles [payer-rate-rows-styles.ts:payerRateRowSx], [payer-rate-rows-styles.ts:payerRateGridSx].
- Schema builders: [add-icd10-code-schema-master.ts:buildAddIcdCodeSchema], [add-cpt-code-schema-master.ts:buildAddCptCodeSchema], [add-payer-schema-master.ts:buildAddPayerSchema], [add-clinician-schema-master.ts:buildAddClinicianSchema], [add-pharmacy-schema-master.ts:buildAddPharmacySchema], [add-instrument-schema-master.ts:buildAddInstrumentSchema] (arg `existingSerials`), [add-recall-type-schema-master.ts:buildAddRecallTypeSchema] (arg `existingNames`); constants schemas [repair-history-schema-master.ts:addRepairSchema], [upload-data-schema-master.ts:uploadDataSchema].
- CPT schema helpers: [add-cpt-code-schema-master.ts:duplicateRates], [add-cpt-code-schema-master.ts:currentProfessionalFee], [add-cpt-code-schema-master.ts:payerRateErrors], [add-cpt-code-schema-master.ts:emptyPayerRate], types [add-cpt-code-schema-master.ts:FeeScheduleRowValues], [add-cpt-code-schema-master.ts:PayerRateRowValues].
- Exported limits: [add-cpt-code-schema-master.ts:CPT_DESCRIPTION_MAX_LENGTH], [add-cpt-code-schema-master.ts:CPT_CODE_LENGTH], [add-cpt-code-schema-master.ts:CPT_MODIFIER_LENGTH], [add-cpt-code-schema-master.ts:CPT_MODIFIER_SLOTS], [add-cpt-code-schema-master.ts:NDC_INVALID], [add-cpt-code-schema-master.ts:FEE_MAX], [add-cpt-code-schema-master.ts:FEE_MAX_LABEL], [add-icd10-code-schema-master.ts:DESCRIPTION_MAX_LENGTH], [add-icd10-code-schema-master.ts:CODE_MAX_LENGTH], [add-instrument-schema-master.ts:INSTRUMENT_NAME_MAX_LENGTH], [add-instrument-schema-master.ts:SERIAL_NUMBER_MAX_LENGTH], [add-payer-schema-master.ts:PAYER_NAME_MAX_LENGTH], [add-payer-schema-master.ts:PAYER_ID_MAX_LENGTH], [add-recall-type-schema-master.ts:RECALL_NAME_MAX_LENGTH], [add-recall-type-schema-master.ts:RECALL_TIMEFRAME_MAX], [repair-history-schema-master.ts:REPAIR_DETAILS_MAX_LENGTH].

## Invariants

Schemas
- ICD-10 code: trimmed, upper-cased, required, max 10, must pass `icdValid`; description required, trimmed, max 250 [add-icd10-code-schema-master.ts:buildAddIcdCodeSchema].
- CPT code: trimmed, upper-cased, required, max 5, `procedureValid`; modifier is an array of up to 4 two-char slots, upper-cased, each blank or `modifierValid`; description required max 250; category required (select) [add-cpt-code-schema-master.ts:buildAddCptCodeSchema].
- NDC is optional; when filled it must normalise via `ndcNormalized` and is stored normalised; a non-blank NDC makes Quantity (> 0) and Unit of Measure required [add-cpt-code-schema-master.ts:buildAddCptCodeSchema].
- Fee columns: blank or digits with up to 2 decimals, max 99,999,999.99; a fee row with any amount requires an Effective Date [add-cpt-code-schema-master.ts:fee], [add-cpt-code-schema-master.ts:feeScheduleRowSchema], [add-cpt-code-schema-master.ts:FEE_MAX].
- Payer rate row: Payer, Provider, Allowed Amount, From Date and End Date required; Facility Allowed optional; End Date must be after From Date [add-cpt-code-schema-master.ts:payerRateRowSchema].
- Payer rates require a current Professional Fee (newest row on or before today, else soonest upcoming); no allowed amount may exceed it; with no fee rows the error lands on `payerRates`, otherwise on the first fee row's blank boxes [add-cpt-code-schema-master.ts:buildAddCptCodeSchema], [add-cpt-code-schema-master.ts:currentProfessionalFee].
- Overlapping periods with the same payer and provider are flagged on the later row; the first row of a pair is kept [add-cpt-code-schema-master.ts:duplicateRates].
- Server `payer_rates` row errors are mapped to row fields; unknown keys fall back to `payerId` [add-cpt-code-schema-master.ts:payerRateErrors], [add-cpt-code-schema-master.ts:RATE_FIELD].
- Payer: name required max 120; payerId trimmed, upper-cased, required, max 20; type required; address optional (lines 120, city 60, zip via `optionalZip`) [add-payer-schema-master.ts:buildAddPayerSchema].
- Clinician: only last and first name required (max 60 each); middle 60, suffix 20, clinic 120, address lines 120, city 60; phone, fax and zip optional-validated [add-clinician-schema-master.ts:buildAddClinicianSchema].
- Pharmacy: only name required (max 160); email, phone, fax, zip validated only when given; contact 80, RCopia ID 40 [add-pharmacy-schema-master.ts:buildAddPharmacySchema].
- Instrument: name required max 80; serial required max 40 and unique case-insensitively against `existingSerials`; date in service optional; manufacturer and model max 60 [add-instrument-schema-master.ts:buildAddInstrumentSchema].
- Recall type: name required max 80 and unique case-insensitively against `existingNames`; description max 250; activity and unit required selects; timeframe digits only, 1 to 120 [add-recall-type-schema-master.ts:buildAddRecallTypeSchema].
- Repair: repair date and details (max 500) required; sent and returned dates optional; returned must not precede sent, and repair date must not precede sent [repair-history-schema-master.ts:addRepairSchema].
- Upload: file required, name must end `.csv`, size at most `IMPORT_MAX_BYTES` and non-zero; entity required; rules tolerate a null file [upload-data-schema-master.ts:uploadDataSchema].

Drawers
- Forms use `mode: 'onTouched'`, are reset on each open (children stay mounted), and focus the first field one animation frame later [add-icd10-code-drawer-master.tsx:AddIcd10CodeDrawerMaster], [add-cpt-code-drawer-master.tsx:AddCptCodeDrawerMaster], [add-payer-drawer-master.tsx:AddPayerDrawerMaster], [add-clinician-drawer-master.tsx:AddClinicianDrawerMaster], [add-pharmacy-drawer-master.tsx:AddPharmacyDrawerMaster], [add-instrument-drawer-master.tsx:AddInstrumentDrawerMaster], [add-recall-type-drawer-master.tsx:AddRecallTypeDrawerMaster].
- Edit mode is `initialValues !== null`; titles and button labels switch between Add/Save [add-payer-drawer-master.tsx:AddPayerDrawerMaster].
- Drawers whose `onSubmit` returns a Promise (ICD, CPT, upload; clinician and pharmacy accept `void | Promise`) stay open on rejection; payer, instrument and recall drawers call `onSubmit` then close immediately without awaiting [add-icd10-code-drawer-master.tsx:submit], [add-clinician-drawer-master.tsx:submit], [add-payer-drawer-master.tsx:submit], [add-instrument-drawer-master.tsx:submit], [add-recall-type-drawer-master.tsx:submit].
- Instrument and recall drawers exclude the record being edited from the duplicate list [add-instrument-drawer-master.tsx:AddInstrumentDrawerMaster], [add-recall-type-drawer-master.tsx:AddRecallTypeDrawerMaster].
- Defaults: recall `timeframe` '1' [add-recall-type-drawer-master.tsx:EMPTY_VALUES]; CPT `workRvu` '0', four blank modifier slots, one blank fee row, no payer rates [add-cpt-code-drawer-master.tsx:EMPTY_VALUES].
- The last fee row cannot be removed; Fee Schedule labels turn required once any payer rate exists [add-cpt-code-drawer-master.tsx:AddCptCodeDrawerMaster].
- A refused CPT save naming payer-rate rows shows "Fix the payer rate(s) marked below" and the banner is dropped when the rate count changes [add-cpt-code-drawer-master.tsx:shownError].
- Server field errors mark boxes red without a sentence (clinician by camelCased key, pharmacy likewise), except `rcopia_id`, which carries its message [add-clinician-drawer-master.tsx:submit], [add-pharmacy-drawer-master.tsx:submit].
- Activity options are active appointment-type names; a saved activity no longer in the list is prepended [add-recall-type-drawer-master.tsx:activityOptions].
- Upload: API errors are shown only while the file and entity equal those that failed; Upload is disabled until file and entity are set; the guide defaults to `ICD_CODES`; the template link is disabled until an entity is chosen [upload-data-drawer-master.tsx:errorsApply], [upload-data-drawer-master.tsx:UploadDataDrawerMaster].
- Repair drawer clears its form after adding (does not close), resets when `instrument` changes, and date pickers disable future dates [repair-history-drawer-master.tsx:submit], [repair-history-drawer-master.tsx:RepairHistoryDrawerMaster].

Tables
- Every table hides columns by breakpoint (`HIDDEN_BELOW_MD`, `HIDDEN_BELOW_SM`), uses fixed layout, `fillHeight`, and passes `error`, `searched`, `filtered` to `DataTable`; `filtered` is `statusFilter !== 'all' || favoritesOnly` (imports: entity or status not `all`) [master-clinician-table.tsx:MasterClinicianTable], [master-data-import-table.tsx:MasterDataImportTable].
- Row actions are permission-gated with `useItemGate`: ICD uses `settings.edit_icd_codes`; payer `settings.edit_payer_master`; CPT, clinician, pharmacy, recall and instrument `settings.edit_clinical_masters`; Delete uses `settings.delete_master_entry`; View is ungated [master-icd-table.tsx:MasterIcdTable], [master-payer-table.tsx:MasterPayerTable], [master-cpt-table.tsx:MasterCptTable].
- Recall timeframe displays as a phrase but sorts on days (`directionFor('timeframe')`) [master-recall-table.tsx:MasterRecallTable].
- CPT modifier is stored comma-joined and displayed " - "-joined; `base_units` 0 shows 0 and only null/undefined shows an em dash [master-cpt-table.tsx:MasterCptTable].
- Import table: Fail and Partial chips are download buttons; Pass/Partial add a count line; rows are not clickable; View is the only action [master-data-import-table.tsx:FailChip], [master-data-import-table.tsx:MasterDataImportTable].
- Phone and Address columns on clinician/pharmacy tables are not sortable; address clipped to `ADDRESS_CELL_CHARS` with full text in a tooltip [master-clinician-table.tsx:MasterClinicianTable], [master-pharmacy-table.tsx:MasterPharmacyTable].
- Favourite is practice-wide, with one set of labels ("Mark as favourite" / "Remove from favourites") [master-favorite-menu.tsx:favoriteMenuItem], [master-favorite.tsx:FavoriteToggle].
- Status chip tones: active/PASS positive, inactive/FAIL negative, PARTIAL and PROCESSING warning [master-status-chip.tsx:META].
- Payer rate editor: changing Payer Type clears payer id/name; picking a payer clears `payerRemoved` and fills a blank payer type; providers are those with a `profile_uuid` [payer-rate-rows.tsx:PayerFields], [payer-rate-rows.tsx:PayerBox], [payer-rate-rows.tsx:PayerRateRows].
- View drawers show blanks through `DetailRow`'s dash fallback; import "Failed" row only when `failed_count > 0`; "Failed Rows" download only for FAIL or PARTIAL [view-import-drawer-master.tsx:ViewImportDrawerMaster]; instrument "Out for repair" uses `isOutForRepair` [view-instrument-drawer-master.tsx:ViewInstrumentDrawerMaster]; CPT-only sections render only for `code_type === 'CPT'` [view-code-drawer-master.tsx:ViewCodeDrawerMaster].
- Payer enrollment: one row per practice x `ENROLL_TYPES`; Enroll shown unless status is `enrolled` and gated by `settings.edit_payer_master`; default status `not_started` [view-payer-drawer-master.tsx:EnrollmentSection], [view-payer-drawer-master.tsx:STATUS].

## Side Effects

- Table data: `useMasterCodesTable('CPT'|'ICD', ...)`, `useMasterPayersTable`, `useMasterCliniciansTable`, `useMasterPharmaciesTable`, `useMasterRecallsTable`, `useMasterInstrumentsTable`, `useMasterImportsTable` fetch paginated, sorted, filtered lists [master-cpt-table.tsx:MasterCptTable], [master-icd-table.tsx:MasterIcdTable], [master-payer-table.tsx:MasterPayerTable], [master-clinician-table.tsx:MasterClinicianTable], [master-pharmacy-table.tsx:MasterPharmacyTable], [master-recall-table.tsx:MasterRecallTable], [master-instrument-table.tsx:MasterInstrumentTable], [master-data-import-table.tsx:MasterDataImportTable].
- Payer enrollment: `usePayerEnrollments(payer.id)` loads practices and enrollments; Enroll calls `enroll.mutateAsync`, then `window.open(res.data.link_url, '_blank', 'noopener')`; failure shows `showError(describeApiError(...))` snackbar [view-payer-drawer-master.tsx:EnrollmentSection].
- Failed-row download: `useDownloadImportErrors(batch)` triggers the download from the Fail chip and the drawer button; the button shows "Downloading..." and an inline error [download-import-errors-button.tsx:DownloadImportErrorsButton], [master-data-import-table.tsx:FailChip].
- CPT payer search and providers: `usePayerSearch(search, payerType)` and `useSettingsPracticeUsersList({ type: 'provider', page_size: 200 })` [payer-rate-rows.tsx:PayerFields], [payer-rate-rows.tsx:PayerRateRows].
- Recall activities: `useSettingsAvailabilityAppointmentTypesList({ page_size: 200 })`, enabled only while open, `staleTime` 5 minutes [add-recall-type-drawer-master.tsx:AddRecallTypeDrawerMaster].
- Sample CSV download: builds a BOM-prefixed Blob in the browser, clicks a temporary anchor, then revokes the object URL; no network call [upload-data-drawer-master.tsx:downloadSample].
- Clipboard: copying CSV headers writes `navigator.clipboard`, shows "Copied" for 2 seconds, and swallows refusal [master-import-guide.tsx:MasterImportGuide].
- Submit rejections: ICD/CPT drawers render `describeApiError` text in an alert; CPT also calls `setError` for rate rows [add-icd10-code-drawer-master.tsx:submit], [add-cpt-code-drawer-master.tsx:submit].
- Repair delete uses a `ConfirmationPopUp` before calling `onDeleteRepair` [repair-history-drawer-master.tsx:RepairHistoryDrawerMaster].
- Navigation, storage: None. Toasts: only the payer enrollment snackbar above; other mutations and toasts live in the parent page.

## Files

| file | role |
|---|---|
| add-clinician-drawer-master.tsx | Add/edit clinician drawer |
| add-clinician-schema-master.ts | Clinician zod schema and values type |
| add-cpt-code-drawer-master.tsx | Add/edit procedure drawer with fee schedule and payer rates |
| add-cpt-code-schema-master.ts | CPT schema, fee/payer-rate helpers, constants |
| add-icd10-code-drawer-master.tsx | Add/edit ICD-10 drawer |
| add-icd10-code-schema-master.ts | ICD-10 zod schema |
| add-instrument-drawer-master.tsx | Add/edit instrument drawer |
| add-instrument-schema-master.ts | Instrument schema with serial uniqueness |
| add-payer-drawer-master.tsx | Add/edit payer drawer |
| add-payer-schema-master.ts | Payer zod schema |
| add-pharmacy-drawer-master.tsx | Add/edit pharmacy drawer |
| add-pharmacy-schema-master.ts | Pharmacy zod schema |
| add-recall-type-drawer-master.tsx | Add/edit recall type drawer |
| add-recall-type-schema-master.ts | Recall type schema with name uniqueness |
| download-import-errors-button.tsx | Button to download a batch's failed rows |
| master-clinician-table.tsx | Clinician directory table |
| master-cpt-table.tsx | Procedure table |
| master-data-import-table.tsx | Import history table |
| master-favorite-menu.tsx | Shared favourite menu item and column |
| master-favorite.tsx | Star toggle button |
| master-icd-table.tsx | ICD-10 table |
| master-import-guide.tsx | Collapsible CSV import guide and validation rules |
| master-instrument-table.tsx | Instrument table with repair count button |
| master-payer-table.tsx | Payer table |
| master-pharmacy-table.tsx | Pharmacy table |
| master-recall-table.tsx | Recall type table |
| master-status-chip.tsx | Record/import status pill |
| payer-rate-rows-styles.ts | sx styles for payer rate rows |
| payer-rate-rows.tsx | Payer rate field-array editor |
| repair-history-drawer-master.tsx | Instrument repair log and add form |
| repair-history-schema-master.ts | Repair zod schema |
| upload-data-drawer-master.tsx | CSV upload drawer |
| upload-data-schema-master.ts | Upload zod schema |
| view-clinician-drawer-master.tsx | Clinician detail view |
| view-code-drawer-master.tsx | ICD/CPT detail view |
| view-import-drawer-master.tsx | Import batch detail view |
| view-instrument-drawer-master.tsx | Instrument detail view |
| view-payer-drawer-master.tsx | Payer detail view with enrollment section |
| view-pharmacy-drawer-master.tsx | Pharmacy detail view |
| view-recall-type-drawer-master.tsx | Recall type detail view |
| master-code-schemas.test.ts | Test (not documented) |

## Verification

Run `npm test` from `frontend/`.
