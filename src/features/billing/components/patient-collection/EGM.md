# billing/components/patient-collection

Patient Collection tab: patients with balances, notices, agency hand-off, payment plans. Verify: `npm test`.

## Interface

- [patient-collection.tsx:PatientCollection] tab component (uses [../../hooks/use-collections.ts:useCollectionsTable, useCollectionActions, exportCollections]).
- [account-dialog.tsx:AccountDialog], type [account-dialog.tsx:AccountAction]; [account-invoices.tsx:AccountInvoices], [account-invoices.tsx:PatientInvoicesFold]; [agency-dialog.tsx:AgencyDialog]; [payment-plan-dialog.tsx:PaymentPlanDialog].
- Schemas: [agency-schema.ts:agencySchema], [agency-schema.ts:AgencyFormValues]; [payment-plan-schema.ts:paymentPlanSchema], [payment-plan-schema.ts:PLAN_FREQUENCY_LABEL], [payment-plan-schema.ts:newPaymentPlan], [payment-plan-schema.ts:toPaymentPlanCreate].
- Data: [patient-collection-data.ts:COLLECTION_STATUS_LABEL], [patient-collection-data.ts:COLLECTION_STATUS_TONE], [patient-collection-data.ts:COLLECTION_THRESHOLD], [patient-collection-data.ts:COLLECTION_BUCKET_TONE], [patient-collection-data.ts:bucketLabel], [patient-collection-data.ts:ATTEMPT_BANDS], [patient-collection-data.ts:canSendToAgency], [patient-collection-data.ts:canRemoveFromAgency], [patient-collection-data.ts:pickableCharges], [patient-collection-data.ts:pickedTotal].
- Styles: [account-invoices-styles.ts:toggleSx, foldCellSx, paymentTableSx, paymentRowSx, paymentHeadSx].

## Invariants

- Agency hand-off / release eligibility only via `canSendToAgency` / `canRemoveFromAgency`.
- Schemas validate form input before payload builders run [payment-plan-schema.ts:toPaymentPlanCreate].

## Side Effects

- Mutations change row status and refresh billing reads [../../hooks/use-collections.ts:useCollectionActions]; CSV export [../../hooks/use-collections.ts:exportCollections].
