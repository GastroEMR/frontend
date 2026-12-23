# utils

## Overview
Pure helpers for the patient Billing screens: statement-ledger construction, status labels/tones, payment-to-invoice mapping, and the zod schema for the Collect Payment form.

## Interface
- [billing-labels.ts:InvoiceStatementEntry] One ledger row (date, description, reference, charge, credit, balance).
- [billing-labels.ts:invoiceStatementEntries] Builds an invoice's running-balance statement: charge, live payments, write-off, cancellation.
- [billing-labels.ts:STATEMENT_TONE] Invoice status to PortalTag tone.
- [billing-labels.ts:PAYMENT_STATUS] Payment status to label and tone.
- [billing-labels.ts:paymentNote] Trimmed patient note of a payment.
- [billing-labels.ts:paymentApplied] Distinct service dates, appointment types, invoice numbers and claim numbers a payment went to.
- [billing-labels.ts:isPayableCard] True for a card whose status is ACTIVE (case-insensitive).
- [collect-schema.ts:collectSchema] Zod schema factory `(balance)` for amount and card.
- [collect-schema.ts:CollectValues] Inferred form values.

## Invariants
- Statement entries start with the invoice charge, then credits sorted by date, each with a rounded running balance [billing-labels.ts:invoiceStatementEntries].
- Released allocations are excluded from credits and from paymentApplied [billing-labels.ts:invoiceStatementEntries], [billing-labels.ts:paymentApplied].
- A write-off row is added only when a write-off date and a nonzero amount exist [billing-labels.ts:invoiceStatementEntries].
- A cancellation row zeroing the balance is added only when status is cancelled, a cancel date exists and balance is above 0 [billing-labels.ts:invoiceStatementEntries].
- paymentApplied falls back to the payment's own appointment when no allocation names a date or type; values are de-duplicated [billing-labels.ts:paymentApplied].
- Payment amount must be money, at least $0.50 (Stripe minimum) and at most the balance [collect-schema.ts:collectSchema].

## Side Effects
- None

## Verification
- Run: `npm test` (from frontend/)
