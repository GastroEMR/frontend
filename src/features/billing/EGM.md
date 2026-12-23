# Billing feature

Frontend billing module: worklists (claims, invoices, remits, AR, collections, appeals, unbilled encounters, cancelled appointments), claim/invoice/remit editors, payments and print sheets. Pages are lazy-loaded; hooks wrap the generated SDK; `index.ts` re-exports pieces for the patient chart and patient portal.

## Layout

| Dir | Role | Contract |
|---|---|---|
| `pages/` | Route-level pages | [./pages/EGM.md] |
| `hooks/` | SDK data hooks | [./hooks/EGM.md] |
| `components/` | Shared cells/table/toolbar and domain subdirs | [./components/EGM.md] |

Domain subdirs: [./components/claims/EGM.md] ([./components/claims/paper-claim/EGM.md]), [./components/invoice/EGM.md], [./components/remits/EGM.md], [./components/payments/EGM.md], [./components/patient-collection/EGM.md], [./components/ar-management/EGM.md], [./components/appeals/EGM.md], [./components/unbilled-encounters/EGM.md], [./components/cancelled-appointments/EGM.md], [./components/test-payment/EGM.md].

## Interface

- [index.ts:billingRoutes] from [routes.tsx:billingRoutes]: `/billing`, `/billing/invoices/new`, `/billing/invoices/:uuid`, `/billing/invoices/:uuid/edit`, `/billing/claims/:uuid`, `/billing/remits/:uuid`, `/billing/remits/:uuid/claims/:claimUuid/post`.
- Re-exports for other features [index.ts]: documents/prints (`InvoiceDocument`, `InvoiceReceiptsDocument`, `ReceiptDocument`, `InvoicePrint`, `LedgerPrint`, `VisitLedgerPrint`, `InvoiceReceiptsPrint`), sheet chrome (`PrintSheetFrame`, `SheetDetails`, `SheetSummary`), payment UI (`CollectPaymentDialog`, `ReceiptDialog`, `SavedCard`, collect-payment style objects), helpers (`canCollect`, `money`, `DASH`, `isMoney`, `paymentModeOf`, `visitLedgerKey`, `visitLedgerLabel`), cells (`StatusChip`, `ProviderCell`, `DotLabel`, `AppointmentTypeCell`), label/tone maps (`CLAIM_STATUS_LABEL`, `CLAIM_STATUS_TONE`, `INVOICE_STATUS_LABEL`, `INVOICE_STATUS_TONE`, `INVOICE_TYPE_LABEL`, `INVOICE_TYPE_COLOR`, `PAYMENT_METHOD_LABEL`, `PAYMENT_REASON_LABEL`, `AWAITING_EOB`), type `BackToState`.

## Invariants

- `/billing` must stay registered in [routes.tsx:billingRoutes]; `nav-items.test.ts` asserts every nav path has a route.
- Pages are lazy chunks [routes.tsx:lazy]; do not import them eagerly.
- Other features consume billing only through [index.ts].
- `src/sdk` is generated; hooks call it, never edit it.
- Lists are newest-first by backend default; do not send a default `ordering`.

## Side Effects

- Backend calls via the SDK in [./hooks/EGM.md]; file open/download and Stripe flows are listed there and in [./components/payments/EGM.md].

## Verification

`npm test` (vitest run), from the frontend root.
