# billing/components/test-payment

Pure helpers for the Stripe test-payment form and polling. Verify: `npm test`.

## Interface

- [test-payment-data.ts:POLL_MS], [test-payment-data.ts:POLL_LIMIT_MS], [test-payment-data.ts:TEST_PAYMENT_STATUS], [test-payment-data.ts:keepPolling] (used by [../../hooks/use-payments.ts:useStripePaymentStatus]).
- [test-payment-data.ts:formatMinorUnits], [test-payment-data.ts:toMinorUnits], [test-payment-data.ts:currencySymbol], [test-payment-data.ts:NEW_CARD], [test-payment-data.ts:DEFAULT_CHECKOUT].
- [test-payment-data.ts:buildTestPaymentSchema], type [test-payment-data.ts:TestPaymentFormValues].

## Invariants

- Polling is bounded by `POLL_LIMIT_MS` [test-payment-data.ts:keepPolling].

## Side Effects

- None (pure).
