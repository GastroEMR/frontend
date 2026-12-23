# components

## Overview
Off-screen PDF sheets for the Billing page, all on the practice's letterhead: invoice, per-invoice statement activity, single receipt, selected receipts and a statement's consolidated receipts.

## Interface
- [portal-billing-sheets.tsx:StatementSheet] Invoice PDF for one statement uuid.
- [portal-billing-sheets.tsx:InvoiceStatementSheet] Statement-activity PDF with running balance.
- [portal-billing-sheets.tsx:ReceiptSheet] Receipt PDF for one payment.
- [portal-billing-sheets.tsx:SelectedReceiptsSheet] One receipt for one payment, or a combined table for several.
- [portal-billing-sheets.tsx:StatementReceiptsSheet] Consolidated receipts for every payment on a statement.

All take `action` (view/download) and `onDone(ok)`.

## Invariants
- Each sheet renders nothing until its data has loaded (all payments for the multi-payment sheets) [portal-billing-sheets.tsx:SelectedReceiptsSheet], [portal-billing-sheets.tsx:StatementReceiptsSheet].
- Any failed read calls `onDone(false)` [portal-billing-sheets.tsx:useFailed].
- Combined receipts are sorted oldest first, show "Account credit" for payments with no allocations, and total the amounts [portal-billing-sheets.tsx:SelectedReceiptsSheet].
- A negative balance prints as "<amount> credit" [portal-billing-sheets.tsx:InvoiceStatementSheet].

## Side Effects
- GET letterhead (5-minute stale time) and logo path via `usePortalLetterhead` [portal-billing-sheets.tsx:usePortalLetterhead].
- GET statement or payment(s) per sheet [portal-billing-sheets.tsx:StatementSheet], [portal-billing-sheets.tsx:SelectedReceiptsSheet].
- Rendering `PrintSheetFrame` produces the PDF (print/download) per `action` [portal-billing-sheets.tsx:StatementSheet].

## Verification
- Run: `npm test` (from frontend/)
