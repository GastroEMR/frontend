# billing/hooks

Data hooks over the generated SDK (`src/sdk`). One `use-*.ts` file per billing domain. Verify: `npm test` (frontend root).

## Interface

- Paging: [use-server-paging.ts:useServerPaging] returns `{params:{page,page_size}, paging(total)}`; [use-server-paging.ts:storedSize] validates saved size (1..100).
- Claims: [use-claims.ts:useClaimsTable], [use-claims.ts:useClaimActions], [use-claims.ts:useSubmitSecondary], [use-claims.ts:useClaimEditor], [use-claims.ts:useSubmitClaim], [use-claims.ts:usePolicyOptions], [use-claims.ts:useClaimSideWrites], [use-claims.ts:useClaimTransfer], [use-claims.ts:usePaperForms], [use-claims.ts:openClaimAttachment], [use-claims.ts:useClaimInvoices], type [use-claims.ts:ClaimSortKey].
- Invoices: [use-invoices.ts:useInvoicesTable], [use-invoices.ts:useInvoiceDetail], [use-invoices.ts:useVisitInvoiceDraft], [use-invoices.ts:useInvoiceActions], [use-invoices.ts:usePatientPick], [use-invoices.ts:useBillableVisits], [use-invoices.ts:useVisitBilling].
- Remits: [use-remits.ts:useRemitsTable], [use-remits.ts:useRemitActions], [use-remits.ts:useRemitDetail], [use-remits.ts:useClaimSearch], [use-remits.ts:openRemitPdf], [use-remits.ts:openClaimEobPdf], [use-remits.ts:useClaimEobs], [use-remits.ts:downloadRemitEra], [use-remits.ts:useClaimLines], [use-remits.ts:useBillingPracticeOptions], type [use-remits.ts:RemitSortKey].
- Payments/Stripe: [use-payments.ts:useBillingRefresh], [use-payments.ts:useCollectPayment], [use-payments.ts:useStripeInvoicePayment], [use-payments.ts:useStripeCopayPayment], [use-payments.ts:useStripePaymentStatus], [use-payments.ts:useReceipt], [use-payments.ts:usePatientCards]; [use-stripe-return.ts:useStripeReturn].
- AR: [use-ar.ts:useArSummary], [use-ar.ts:useArList], [use-ar.ts:useArAccount], types [use-ar.ts:ArKind], [use-ar.ts:ArQuery].
- Collections: [use-collections.ts:collectionParams], [use-collections.ts:useCollectionsTable], [use-collections.ts:useCollectionAccount], [use-collections.ts:useCollectionActions], [use-collections.ts:exportCollections].
- Appeals: [use-appeals.ts:useAppealsTable], [use-appeals.ts:isOpenAppeal], [use-appeals.ts:useClaimAppeal], [use-appeals.ts:appealPdf].
- Worklists: [use-unbilled.ts:useUnbilled], [use-unbilled.ts:useVisitEligibility], [use-cancelled-appointments.ts:useCancelledAppointments], [use-cancelled-appointments.ts:useCancelledAppointment].
- Lookups: [use-billing-lookups.ts:useProviderOptions], [use-billing-lookups.ts:useLocationOptions], [use-billing-lookups.ts:useCodeSearch].
- Navigation: [use-back-to.ts:useBackTo], type [use-back-to.ts:BackToState].

## Invariants

- A new query signature resets the page to 1 [use-server-paging.ts:useServerPaging]; API pages are 1-based, paginator 0-based.
- Money-moving mutations invalidate every query whose key starts with `/api/billing/` [use-payments.ts:useBillingRefresh].
- Visit draft/billing reads use `gcTime: 0, staleTime: 0` so they are never cached [use-invoices.ts:useVisitInvoiceDraft, useVisitBilling].
- Stripe return params are acted on once per payment (`handled` ref) and then deleted from the URL [use-stripe-return.ts:useStripeReturn]; a `success` return is trusted only once status is `paid`.
- Status polling stops per `keepPolling` [use-payments.ts:useStripePaymentStatus].
- Inactive cards are excluded; default card sorts first; only `chargeable` cards are Stripe options [use-payments.ts:usePatientCards].
- Practice user/location lookups use `STALE_TIME` [use-billing-lookups.ts:useProviderOptions, useLocationOptions].

## Side Effects

- Network via SDK in every file.
- localStorage `billing.rowsPerPage.<name>` read/write [use-server-paging.ts:useServerPaging].
- `window.open` for attachments [use-claims.ts:openClaimAttachment]; PDF/ERA open/download [use-remits.ts:openRemitPdf, openClaimEobPdf, downloadRemitEra], [use-appeals.ts:appealPdf]; CSV download [use-collections.ts:exportCollections].
- Cancels a Stripe checkout and rewrites URL search params [use-stripe-return.ts:useStripeReturn].
