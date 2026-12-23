# pages

## Overview
The Billing page (account tiles, Statements and Payment History tabs with PDF actions) and the Collect Payment page, where the patient pays an invoice via Stripe checkout or a saved card.

## Interface
- [patient-billing-page.tsx:PatientBillingPage] Default export; tabs, stat tiles, row action menus, receipt selection.
- [patient-collect-payment-page.tsx:PatientCollectPaymentPage] Default export; route `/patient/billing/pay/:uuid`.

## Invariants
- Active tab comes from `?tab=payments` or `?tab=estimates` (a design, dummy data only), otherwise statements [patient-billing-page.tsx:PatientBillingPage].
- "Make Payment" is offered only for a positive balance with status pending or partially_paid [patient-billing-page.tsx:Statements].
- "View Receipts" appears only when paid_amount is above 0 [patient-billing-page.tsx:Statements].
- Only payments with a receipt number and status succeeded are selectable or downloadable [patient-billing-page.tsx:Payments].
- Balance tile switches to "Credit on File" when the balance is negative [patient-billing-page.tsx:PatientBillingPage].
- Collect form appears only for positive balance with pending/partially_paid status, else "nothing left to pay" [patient-collect-payment-page.tsx:PatientCollectPaymentPage].
- Amount is validated against the balance; each attempt carries a fresh `request_id`, renewed after an API answer, 3-D Secure failure, so a no-response retry reuses it [patient-collect-payment-page.tsx:CollectForm].
- Unsuccessful status other than `paid` shows a "still processing" message and does not navigate [patient-collect-payment-page.tsx:CollectForm].
- A removed card that was selected is deselected; removal needs confirmation [patient-collect-payment-page.tsx:CollectForm].

## Side Effects
- `?checkout=success` shows a success toast and invalidates statements, payments and account statement; any other value shows an error toast; both params are then removed [patient-billing-page.tsx:PatientBillingPage].
- Error toast when a PDF fails [patient-billing-page.tsx:PatientBillingPage].
- Navigates to `/patient/billing/pay/<uuid>` from menus [patient-billing-page.tsx:Statements], [patient-billing-page.tsx:Payments].
- POST pay; if `checkout_url` returned, `window.location.assign` to Stripe [patient-collect-payment-page.tsx:CollectForm].
- Loads Stripe.js and runs `confirmCardPayment` for 3-D Secure, then re-posts pay [patient-collect-payment-page.tsx:CollectForm].
- On paid, navigates to `/patient/billing?tab=payments&checkout=success` [patient-collect-payment-page.tsx:PatientCollectPaymentPage].
- Add card via Stripe dialog and remove card via hooks [patient-collect-payment-page.tsx:CollectForm].
- Reads `notice` from router location state [patient-collect-payment-page.tsx:PatientCollectPaymentPage].

## Verification
- Run: `npm test` (from frontend/)
