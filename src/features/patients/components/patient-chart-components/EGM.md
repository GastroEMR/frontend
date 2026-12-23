# Patient Chart Components

## Overview

The UI of a patient's chart under `features/patients/components/patient-chart-components`. A chart is a banner ([chart-banner.tsx:ChartBanner]), a sidebar of sections ([chart-sidebar.tsx:ChartSidebar]) and one module per section. Every module renders inside [chart-primitives.tsx:ModuleFrame], lists its rows in a [patient-chart-styles.ts:chartTableSx] table and gates writes with `PermissionGate` / `useItemGate` and `patient.locked`. Data comes from hooks in `../../hooks` (not in this folder). Form dialogs pair with a zod schema in this folder. Print is `window.print()` over `@media print` rules, except the interview sheet, which builds a PDF.

All paths below are relative to this folder. Test files were excluded from the read.

## Interface

### Profile

| symbol | purpose | citation |
|---|---|---|
| ProfileModule (default) | Profile section: tabs info / insurance / cards, edit drawers, card dialogs, activate/deactivate record | [profile-module.tsx:ProfileModule] |
| ProfileInfoTab (default) | Read-only registration record as `ChartSection` + `FieldGrid`, plus providers, pharmacies, support persons | [profile-info-tab.tsx:ProfileInfoTab] |
| ProfileInsuranceTab (default) | One banded section per policy with card faces, Edit, Set as Primary, eligibility actions | [profile-insurance-tab.tsx:ProfileInsuranceTab] |
| ProfileCardsTab (default) | Payment card table with edit, set default, toggle status, delete confirmations | [profile-cards-tab.tsx:ProfileCardsTab] |
| EditPatientDrawer (default) | Edit Info drawer reusing Add Patient sections; sends one `usePatientsPartialUpdate` PATCH | [edit-patient-drawer.tsx:EditPatientDrawer] |
| InsuranceFormDrawer (default) | Add / edit one policy via `PolicyFields` on `policies[0]`; shows `EligibilityHistory` when editing | [insurance-form-drawer.tsx:InsuranceFormDrawer] |
| StripeCardDialog (default, generic) | Add Card through Stripe's own card field and a SetupIntent | [stripe-card-dialog.tsx:StripeCardDialog] |
| EditCardDialog (default), EditCardBody | Edit holder, expiry, default; number is masked and fixed | [edit-card-dialog.tsx:EditCardDialog], [edit-card-dialog.tsx:EditCardBody] |

### Banner, alerts and flags

| symbol | purpose | citation |
|---|---|---|
| ChartBanner (default) | Identity, flags, last visit / balance / portal, top alert and quick note, action rail | [chart-banner.tsx:ChartBanner] |
| PatientFlagsDialog (default) | Staged flag editor; calls `onSave(draft)` once; Save disabled until the draft differs | [patient-flags-dialog.tsx:PatientFlagsDialog] |
| AlertsSummaryDialog (default) | Digest of active allergies, problems and alert notes with Review in chart / Got it | [alerts-summary-dialog.tsx:AlertsSummaryDialog] |
| alerts-summary styles | `summaryBodySx`, `ledeSx`, `priorityIconSx`, `alertCardSx`, `clinicalCardSx`, `sectionTitleSx`, `alertHeadSx`, `alertWhereSx`, `alertBodySx`, `alertMetaSx`, `alertListSx`, `footerSx` | [alerts-summary-dialog-styles.ts:alertCardSx] (all exports in that file) |
| ChartSidebar (default) | Section links filtered by `usePermissionCheck`, plus Back to Patients | [chart-sidebar.tsx:ChartSidebar] |

### Shared primitives

| symbol | purpose | citation |
|---|---|---|
| ModuleFrame | Module head (h2 title, tabs, actions) over body; `hideTitle` keeps h2 visually hidden but prints the title | [chart-primitives.tsx:ModuleFrame] |
| ChartSection | Titled white card, optional `banded` head, badge, action | [chart-primitives.tsx:ChartSection] |
| FieldGrid, ChartField | Label/value grid; wide fields ordered last; blank value reads the BLANK constant | [chart-primitives.tsx:FieldGrid], [chart-primitives.tsx:ChartField] |
| ItemList, ChartItem | Bulleted title + chip + meta lines, or `emptyText` | [chart-primitives.tsx:ItemList], [chart-primitives.tsx:ChartItem] |
| ChartCard | Clinical card with optional View All and add button | [chart-primitives.tsx:ChartCard] |
| SectionPlaceholder | "Releasing soon" placeholder inside `ModuleFrame` | [chart-primitives.tsx:SectionPlaceholder] |
| Clip | Re-exported from `components/common` | [chart-primitives.tsx:Clip] |

### Clinical

| symbol | purpose | citation |
|---|---|---|
| ClinicalModule (default) | Read-only face sheet of cards, each linking to its section via View All; Print Chart button | [clinical-module.tsx:ClinicalModule] |
| VitalsModule (default) | Vitals table, date filter, expandable notes, print with notes unfolded | [vitals-module.tsx:VitalsModule] |
| VitalsFormDialog (default) | Add / edit one vitals set; BMI computed; at least one reading required | [vitals-form-dialog.tsx:VitalsFormDialog] |
| vitals schema | `vitalsFormSchema`, `VitalsFormValues`, `bloodPressureField`, `HEIGHT_IN`, `WEIGHT_LB`, `TEMPERATURE_F`, `RESPIRATORY_RATE`, `NO_VITALS`, `hasAnyVital`, `bmiFrom`, `VITAL_FIELD_PATHS`, `emptyVitalsValues`, `fromVitalRow`, `toVitalBody` | [vitals-form-schema.ts:vitalsFormSchema] (all exports in that file) |
| DiagnosesModule (default) | Diagnosis table, status filter, add / edit / view / delete | [diagnoses-module.tsx:DiagnosesModule] |
| DiagnosisFormDialog (default) | ICD-10 picker through `useIndicationSearch`; resolve date shown only when Historical | [diagnosis-form-dialog.tsx:DiagnosisFormDialog] |
| AllergiesModule (default) | Allergy table, status filter, add / edit / view / delete | [allergies-module.tsx:AllergiesModule] |
| AllergyFormDialog (default) | Add / edit one allergy; Save disabled on an unchanged edit | [allergy-form-dialog.tsx:AllergyFormDialog] |
| MedicationsModule (default) | API-backed Active / Past / During Procedure tabs; add / edit / delete only for chart-typed entries | [medications-module.tsx:MedicationsModule] |
| MedicationFormDialog (default) | Add / edit a chart-typed medication | [medication-form-dialog.tsx:MedicationFormDialog] |
| MedicationModule (default) | Fixture-backed Medication tabs, client-side search and paging | [medication-module.tsx:MedicationModule] |
| TasksModule (default) | Wraps `TaskWorkspace` for one patient inside `ModuleFrame` | [tasks-module.tsx:TasksModule] |
| AppointmentsModule (default) | Upcoming / past tables (tab in URL) with the Scheduler's dialogs | [appointments-module.tsx:AppointmentsModule] |
| VisitNotesModule (default) | Encounter list; View Encounter, Continue Encounter (unsigned and unlocked only) | [visit-notes-module.tsx:VisitNotesModule] |

### History

| symbol | purpose | citation |
|---|---|---|
| HistoryModule (default) | Medical / surgical / social tabs (tab in URL), CRUD with dialogs | [history-module.tsx:HistoryModule] |
| MedicalHistoryDialog, SurgicalHistoryDialog, SocialHistoryDialog | Add / edit dialogs sharing one internal shell | [history-form-dialogs.tsx:MedicalHistoryDialog], [history-form-dialogs.tsx:SurgicalHistoryDialog], [history-form-dialogs.tsx:SocialHistoryDialog] |
| HistoryViewDialog, ViewField | Read-only label/value dialog, blank reads BLANK | [history-form-dialogs.tsx:HistoryViewDialog], [history-form-dialogs.tsx:ViewField] |
| HistoryQuickEdit (default), HistoryKind, HistoryPending, HistoryQuickEditProps | Add / edit / delete dialogs for the encounter rail, filed under `appointmentUuid` | [history-quick-edit.tsx:HistoryQuickEdit], [history-quick-edit.tsx:HistoryKind], [history-quick-edit.tsx:HistoryPending], [history-quick-edit.tsx:HistoryQuickEditProps] |
| history bodies | `medicalBody`, `surgicalBody`, `diagnosisBody`, `allergyBody`, `socialBody`: form values to API write bodies | [history-bodies.ts:medicalBody] (all exports in that file) |
| rail dialogs | `DocumentAddDialog`, `DocumentEditDialog`, `VitalsAddDialog`, `VitalsEditDialog` for the encounter rail | [rail-add-dialogs.tsx:DocumentAddDialog], [rail-add-dialogs.tsx:DocumentEditDialog], [rail-add-dialogs.tsx:VitalsAddDialog], [rail-add-dialogs.tsx:VitalsEditDialog] |

### Orders

| symbol | purpose | citation |
|---|---|---|
| OrdersModule (default) | Lab / Imaging / Non-Visit tabs, detail views, result upload and preview | [orders-module.tsx:OrdersModule] |
| LabOrderDetail (default), LabOrderView | One lab order: step through tests, Report or Requisition, zoom, uploaded results | [lab-order-detail.tsx:LabOrderDetail], [lab-order-detail.tsx:LabOrderView] |
| OrderDetail (default), UploadResultButton, OrderResult | Imaging / non-visit detail layout; `UploadResultButton` gated by `chart.create_order` | [order-detail.tsx:OrderDetail], [order-detail.tsx:UploadResultButton], [order-detail.tsx:OrderResult] |
| LabOrderFormDialog (default) | Place / edit a lab order with a field array of tests and ICD codes | [lab-order-form-dialog.tsx:LabOrderFormDialog] |
| ImagingOrderDialog, NonVisitOrderDialog | Add / edit imaging and non-visit orders | [order-form-dialogs.tsx:ImagingOrderDialog], [order-form-dialogs.tsx:NonVisitOrderDialog] |
| LabResultUploadDialog (default) | Upload lab result; `kind` "lab" or "order"; `onSave(values, print)` | [lab-result-upload-dialog.tsx:LabResultUploadDialog] |
| ImagingResultUploadDialog (default) | Upload imaging result tied to an order or none | [imaging-result-upload-dialog.tsx:ImagingResultUploadDialog] |
| order styles | `orderTitleSx`, `orderSubSx`, `orderTextCellSx`, `orderSearchSx`, `orderFilterSx` | [orders-module-styles.ts:orderTitleSx] (all exports in that file) |
| lab detail styles | `labDetailSx`, `labDetailNavSx`, `labDetailTitleSx`, `labDetailNameSx`, `labDetailCountSx`, `labDetailTabsSx`, `labDetailCardSx`, `labKvGridSx`, `labKvRowSx`, `labKvLabelSx`, `labKvValueSx`, `labSectionTitleSx`, `labSectionMetaSx`, `labBodyTextSx`, `labResultsSx`, `labAbnormalSx`, `labNoReportSx`, `labZoomSx`, `labZoomButtonSx` | [lab-order-detail-styles.ts:labDetailSx] (all exports in that file) |
| lab form styles | `labDialogSx`, `labFormSx`, `labBodySx`, `labDetailsPaneSx`, `labTestsPaneSx`, `labTestsHeadSx`, `labTestsListSx`, `labFooterSx`, `labEntrySx`, `labEntryHeadSx`, `labEntryDeleteSx`, `labIcdBoxSx`, `labIcdLabelSx`, `labDotSx`, `labIcdHintSx`, `labHintSx` | [lab-order-form-styles.ts:labDialogSx] (all exports in that file) |

### Billing

| symbol | purpose | citation |
|---|---|---|
| BillingModule (default) | Ledger / invoices / claims / payments / estimates tabs (tab in URL), stat tiles, print and download sheets, collect payment, receipts | [billing-module.tsx:BillingModule] |
| LedgerVisits (default) | Ledger by appointment: ticking, expanding, per-visit download | [ledger-visits.tsx:LedgerVisits] |

### Documents

| symbol | purpose | citation |
|---|---|---|
| DocumentsModule (default) | Server-side search, type filter, sort, paging; preview, signed-URL download, zip of selected, upload / edit / delete | [documents-module.tsx:DocumentsModule] |

### Notes

| symbol | purpose | citation |
|---|---|---|
| NotesModule (default) | Notes / alerts / letters tabs (tab in URL); letters are read-only | [notes-module.tsx:NotesModule] |
| NoteFormDialog (default) | Add / edit a note; alert variant adds priority and visible-at | [note-form-dialog.tsx:NoteFormDialog] |
| note styles | See "Styles" below | [patient-chart-styles.ts:noteViewTextSx] |

### Print letterheads and sheets

| symbol | purpose | citation |
|---|---|---|
| ChartPrintLetterhead (default) | Practice letterhead for chart prints; configured header or profile fallback; `onScreen` shows it on screen | [chart-print-letterhead.tsx:ChartPrintLetterhead] |
| InterviewPrintHeader | Letterhead for the interview sheet in true inches from the print configuration | [interview-print-letterhead.tsx:InterviewPrintHeader] |
| InterviewPrintSheet (default) | Renders interview form, rasterizes it to a PDF, hands it to the browser print dialog | [interview-print-sheet.tsx:InterviewPrintSheet] |

### Schemas

| symbol | purpose | citation |
|---|---|---|
| allergyFormSchema(born), AllergyFormValues | Allergen needs a letter; onset not before `born` | [allergy-form-schema.ts:allergyFormSchema] |
| diagnosisFormSchema, DiagnosisFormValues, diagnosisLabel, HISTORICAL_RESOLVE_DATE, ACTIVE_RESOLVE_DATE | Resolve date rules by status | [diagnosis-form-schema.ts:diagnosisFormSchema], [diagnosis-form-schema.ts:diagnosisLabel] |
| pastDate, buildMedicalHistorySchema, buildSurgicalHistorySchema, buildSocialHistorySchema and value types | History schemas parameterised by date of birth | [history-form-schemas.ts:pastDate], [history-form-schemas.ts:buildMedicalHistorySchema], [history-form-schemas.ts:buildSurgicalHistorySchema], [history-form-schemas.ts:buildSocialHistorySchema] |
| medicationFormSchema | Chart-typed medication | [medication-form-schema.ts:medicationFormSchema] |
| noteFormSchema, emptyNoteValues | Note and alert-note form | [note-form-schema.ts:noteFormSchema], [note-form-schema.ts:emptyNoteValues] |
| cardFormSchema, emptyCardValues, CardFormValues, plus everything re-exported from `lib/card-number` | Card form; number required only when `requireNumber` | [card-form-schema.ts:cardFormSchema], [card-form-schema.ts:emptyCardValues] |
| labOrderFormSchema, toLabOrderBody, fromLabOrder, icdOption, emptyLabOrderEntry, pickLabTest | Lab order form and mapping | [lab-order-form-schema.ts:labOrderFormSchema], [lab-order-form-schema.ts:toLabOrderBody], [lab-order-form-schema.ts:fromLabOrder], [lab-order-form-schema.ts:icdOption], [lab-order-form-schema.ts:pickLabTest] |
| labResultFormSchema, emptyLabResult, toLabResultUpload | Lab result upload | [lab-result-form-schema.ts:labResultFormSchema], [lab-result-form-schema.ts:toLabResultUpload] |
| imagingResultFormSchema, emptyImagingResult, imagingResultDocumentName, toImagingResultBody | Imaging result upload | [imaging-result-form-schema.ts:imagingResultFormSchema], [imaging-result-form-schema.ts:toImagingResultBody] |
| imagingOrderSchema, nonVisitOrderSchema, empty*/`*Values`/`to*Body` helpers | Order dialogs | [order-form-schemas.ts:imagingOrderSchema], [order-form-schemas.ts:nonVisitOrderSchema] |
| vitals schema | See Clinical | [vitals-form-schema.ts:vitalsFormSchema] |

### Styles

| symbol | purpose | citation |
|---|---|---|
| Banner: `bannerSx`, `bannerIdentitySx`, `bannerBodySx`, `bannerRightSx`, `bannerNameRowSx`, `bannerNameSx`, `bannerMrnSx`, `flagChipSx`, `flagAddSx`, `factsGridSx`, `factSx`, `boxesSx`, `infoBoxSx`, `detailsGridSx`, `warnBoxSx`, `boxLabelSx`, `boxValueSx`, `boxInlineSx`, `warnHeadSx`, `warnHeadButtonsSx`, `warnEmptySx`, `warnLabelSx`, `warnAlertSx`, `warnNoteSx`, `railSx`, `railButtonSx` | Banner layout | [patient-chart-styles.ts:bannerSx] |
| Frame: `bodySx`, `sidebarSx`, `sidebarRowSx`, `workspaceSx`, `moduleHeadSx`, `moduleTitleSx`, `moduleActionsSx` | Chart frame; print unwinds scroll areas | [patient-chart-styles.ts:bodySx], [patient-chart-styles.ts:moduleHeadSx] |
| Profile: `sectionSx`, `sectionHeadSx`, `bandedHeadSx`, `sectionTitleSx`, `sectionActionsSx`, `sectionBodySx`, `fieldGridSx`, `fieldLabelSx`, `fieldValueSx`, `fieldEmptySx`, `listsRowSx`, `itemSx`, `itemHeadSx`, `itemMetaSx`, `itemEmptySx`, `cardFacesSx`, `cardCellSx`, `medNameSx`, `subLineSx`, `expiredSx`, `fieldHintSx`, `infoIconSx`, `fieldErrorSx`, `wideFieldSx` | Profile sections and cards | [patient-chart-styles.ts:fieldGridSx] |
| Clinical: `clinicalGridSx`, `clinicalColumnSx`, `pairListSx`, `chartCardSx`, `chartCardHeadSx`, `chartCardTitleSx`, `chartCardBodySx`, `placeholderSx` | Clinical cards | [patient-chart-styles.ts:clinicalGridSx] |
| Tables and dialogs: `chartTableSx`, `noWrapCellSx`, `formGridTwoSx`, `vitalsDialogFormSx`, `vitalsDialogBodySx`, `vitalsDialogFooterSx`, `vitalsDialogErrorSx`, `noteRowCellSx`, `noteToggleSx`, `noteGridSx`, `noteBlockSx`, `wrapCellSx`, `noteViewTextSx`, `inactiveInfoSx`, `documentToolbarSx`, `documentTypeFilterSx`, `drawerFormSx`, `drawerScrollerSx`, `drawerStackSx`, `vitalsDateSx` | Tables, dialogs, drawers | [patient-chart-styles.ts:chartTableSx] |
| Letterhead: `configLetterheadSx`, `letterheadSx` | Hidden on screen, shown in `@media print` | [patient-chart-styles.ts:letterheadSx], [patient-chart-styles.ts:configLetterheadSx] |

## Invariants

- Writes are gated twice: a permission (for example `chart.edit_allergies` [allergies-module.tsx:AllergiesModule], `chart.edit_vitals` [vitals-module.tsx:VitalsModule], `chart.upload_document` / `chart.delete_document` [documents-module.tsx:DocumentsModule], `chart.edit_profile` [profile-cards-tab.tsx:ProfileCardsTab]) and `patient.locked`. Reads (View, Preview, Download) stay open on a locked chart [documents-module.tsx:DocumentsModule].
- Entries added from the chart carry `appointment: null`; only an encounter rail sends one [history-module.tsx:HistoryModule], [diagnoses-module.tsx:DiagnosesModule], [history-quick-edit.tsx:HistoryQuickEdit].
- Chart tabs live in the URL: appointments, billing, history, notes [appointments-module.tsx:AppointmentsModule], [billing-module.tsx:BillingModule], [history-module.tsx:HistoryModule], [notes-module.tsx:NotesModule]. Profile, medications and orders tabs are local state [profile-module.tsx:ProfileModule], [medications-module.tsx:MedicationsModule], [orders-module.tsx:OrdersModule].
- Tables send no default `ordering`; Documents sends one only after a user sort [documents-module.tsx:DocumentsModule].
- Dialogs mount only while open and `onSave` must reject with the API error so `useServerSubmit` can place it under the field [allergy-form-dialog.tsx:AllergyFormDialog], [history-form-dialogs.tsx:MedicalHistoryDialog].
- Only the card brand and last four are kept. A full number or CVV is never stored, and editing a card cannot change its number [card-form-schema.ts:cardFormSchema], [edit-card-dialog.tsx:EditCardDialog], [profile-cards-tab.tsx:ProfileCardsTab]. The Stripe dialog sends the number to Stripe only [stripe-card-dialog.tsx:StripeCardDialog].
- Diagnosis: Historical needs a resolve date, Active forbids one, and a resolve date must be after onset [diagnosis-form-schema.ts:diagnosisFormSchema]. The form clears resolve date when status is not Historical [diagnosis-form-dialog.tsx:DiagnosisFormDialog].
- Medical history: resolved date is required and checked only when status is Resolved [history-form-schemas.ts:buildMedicalHistorySchema]. A smoker's packs and years are required, and years cannot exceed age [history-form-schemas.ts:buildSocialHistorySchema].
- Vitals: at least one reading is required [vitals-form-schema.ts:hasAnyVital]; BMI is computed as 703 x lb / in^2 to one decimal, only when height and weight are within limits [vitals-form-schema.ts:bmiFrom].
- Lab order: each entry needs a test and an ICD code, and duplicate tests are rejected [lab-order-form-schema.ts:labOrderFormSchema].
- Only chart-typed medications (`isChartEntry`) show an action menu [medications-module.tsx:MedicationsModule]. `MedicationModule` is fixture data, not API data [medication-module.tsx:MedicationModule].
- Visit Payments billing tab is disabled; its code is commented out [billing-module.tsx:BillingModule].
- Print: `data-no-print` hides controls; `chartTableSx` and `bodySx` unwind scroll areas under `@media print` [patient-chart-styles.ts:chartTableSx], [patient-chart-styles.ts:bodySx]. The letterhead is `display: none` on screen unless `onScreen` [patient-chart-styles.ts:letterheadSx], [chart-print-letterhead.tsx:ChartPrintLetterhead].
- Interview sheet prints only when ready: patient, interview, config loaded and the signature and logo fetched or errored [interview-print-sheet.tsx:InterviewPrintSheet]. `onDone(ok)` fires once and the caller unmounts it.
- Flags in the dialog are a draft; nothing is written until Save [patient-flags-dialog.tsx:PatientFlagsDialog]. Banner writes only the diff, adds by label uuid and removes by assignment uuid [chart-banner.tsx:ChartBanner].
- Edit Patient sends `guarantor: null` for an adult and the guarantor payload for a minor [edit-patient-drawer.tsx:EditPatientDrawer].

## Side Effects

- Network via SDK hooks and feature hooks, in the module that owns them:
  - Banner: `usePatientsPartialUpdate` (photo), `usePatientsResendInviteCreate`, `useChatConversationsCreate` (then `navigate` to the chat thread), flag add/remove, note create/update, query invalidation [chart-banner.tsx:ChartBanner].
  - Profile: `useInvalidatingMutation(usePatientsPartialUpdate)` [edit-patient-drawer.tsx:EditPatientDrawer]; insurance and payment card mutations; status toggle [profile-module.tsx:ProfileModule]; Stripe SetupIntent start and confirm with Stripe [stripe-card-dialog.tsx:StripeCardDialog].
  - Clinical lists, history, orders, notes, vitals, documents and medications use `usePatient*` hooks [clinical-module.tsx:ClinicalModule], [orders-module.tsx:OrdersModule], [notes-module.tsx:NotesModule], [vitals-module.tsx:VitalsModule], [medications-module.tsx:MedicationsModule].
  - Orders: result files are filed as chart documents first, then linked to the order [orders-module.tsx:OrdersModule].
  - Documents: `queryClient.fetchQuery(documentSignedUrlQuery(...))` then `window.location.assign(url)`; zip via `downloadDocumentsZip` [documents-module.tsx:DocumentsModule].
- `window.print()`: [chart-banner.tsx:ChartBanner], [clinical-module.tsx:ClinicalModule], [vitals-module.tsx:VitalsModule] (after unfolding notes, restored on `afterprint`).
- PDF print: `elementToPdf` and `printPdfBlob` after a 500 ms timer [interview-print-sheet.tsx:InterviewPrintSheet]. Billing prints and downloads render `InvoicePrint`, `LedgerPrint`, `VisitLedgerPrint`, `InvoiceReceiptsPrint` [billing-module.tsx:BillingModule].
- Navigation: `useNavigate` in banner, appointments, billing, history, notes, visit notes, clinical, sidebar links.
- `window.location.reload()` and `window.crossOriginIsolated` read [stripe-card-dialog.tsx:StripeCardDialog].
- `window.setTimeout`, `requestAnimationFrame`, `afterprint` listener [interview-print-sheet.tsx:InterviewPrintSheet], [vitals-module.tsx:VitalsModule].
- Object-URL fetches for the logo and signature via `useObjectUrl` [chart-print-letterhead.tsx:ChartPrintLetterhead], [interview-print-sheet.tsx:InterviewPrintSheet].
- DOM write: the sidebar sets the strip's `scrollLeft` in a ref callback [chart-sidebar.tsx:ChartSidebar].
- Storage: none (no `localStorage` or `sessionStorage` in these files).
- Toasts through `useSnackbar` in every module.

## Verification

Run from `frontend/`:

```
npm test
```

Vitest includes only `*.test.ts` files (per `frontend/CLAUDE.md`). Optionally run `npm run lint` and `npm run build`.
