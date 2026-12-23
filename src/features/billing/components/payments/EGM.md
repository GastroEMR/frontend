# billing/components/payments

Collect Payment, receipts, ledgers, write-off/reason confirms and shared print-sheet chrome. Verify: `npm test`.

## Interface

- Dialogs: [collect-payment-dialog.tsx:CollectPaymentDialog] (default), [collect-payment-dialog.tsx:SavedCard]; [receipt-dialog.tsx:ReceiptDialog] (default), [receipt-dialog.tsx:ReceiptDocument], [receipt-dialog.tsx:RECEIPT_THANKS], type [receipt-dialog.tsx:ReceiptPayment]; [reason-confirm.tsx:ReasonConfirm]; [write-off-confirm.tsx:WriteOffConfirm]; [invoice-picker.tsx:InvoicePicker].
- Prints: [ledger-print.tsx:LedgerPrint] (default), [ledger-print.tsx:VisitLedgerPrint]; [invoice-receipts-print.tsx:InvoiceReceiptsPrint] (default), [invoice-receipts-print.tsx:InvoiceReceiptsDocument].
- Sheet chrome: [print-sheet.tsx:PrintSheetFrame], [print-sheet.tsx:SheetDetails], [print-sheet.tsx:SheetSummary], [print-sheet.tsx:SheetTotalLine], [print-sheet.tsx:SheetNote], types [print-sheet.tsx:SheetAction], [print-sheet.tsx:SheetLetterhead]; styles [print-sheet-styles.ts:sheetHeadingSx, sheetCaptionSx, sheetDetailsSx, sheetDetailColumnSx, sheetSectionTitleSx, sheetTableSx, sheetTotalLineSx, sheetSummarySx, sheetSummaryCellSx, sheetThanksSx].
- Collect styles: [collect-payment-styles.ts:topGridSx, panelSx, panelTitleSx, panelSubSx, miniTableSx, miniRowSx, miniHeadSx, pickRowSx, pickHeadSx, methodSx, dotSx, cardRailSx, cardTileSx, cardChipSx, activeDotSx, brandSx, cardNumberSx].
- Schema/helpers: [payment-schema.ts:paymentSchema], [payment-schema.ts:reasonSchema], [payment-schema.ts:PAYMENT_METHOD_LABEL], [payment-schema.ts:PAYMENT_REASON_LABEL], [payment-schema.ts:REFERENCE_LABEL], [payment-schema.ts:paymentModeOf], [payment-schema.ts:splitTotal], [payment-schema.ts:newPayment], [payment-schema.ts:initialCard], [payment-schema.ts:NO_CARD], [payment-schema.ts:REASON_OF_INVOICE_TYPE], [payment-schema.ts:sharedReason], [payment-schema.ts:toPaymentCreate], [payment-schema.ts:toStripePayment], types [payment-schema.ts:CollectMethod, PaymentFormValues, PaymentSplitValues, ReasonFormValues].
- [visit-ledger.ts:visitLedgerKey], [visit-ledger.ts:visitLedgerLabel].
- [receipt-wallet.ts:walletEntries], [receipt-wallet.ts:walletLeft], type [receipt-wallet.ts:WalletEntry]: a receipt's Wallet section.

## Invariants

- Payment form payloads are built only through [payment-schema.ts:toPaymentCreate] / [payment-schema.ts:toStripePayment].
- Stripe-charged cards must be `chargeable` [../../hooks/use-payments.ts:usePatientCards].
- Re-exported to portal/chart via [../../index.ts].
- A receipt's Wallet lines (added at payment time, returned by a cancelled invoice, paid out by `from_credit` allocations) sum to what is left in the wallet from that payment; a visit's held copay is not wallet money [receipt-wallet.ts:walletEntries].

## Side Effects

- Collect/Stripe mutations refresh all `/api/billing/` reads [../../hooks/use-payments.ts:useBillingRefresh].
- Print sheets view or download PDF via `viewPdf` / `downloadBlob` [print-sheet.tsx:PrintSheetFrame].
