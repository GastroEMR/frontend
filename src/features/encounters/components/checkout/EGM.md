# checkout
## Overview
Step 6 (front desk patient check-out). A thin wrapper that renders a read-only patient overview card above the generic spec form inside `DocumentStep`, with the signature rendered after the form.
## Interface
- Default export `CheckoutStep` (props encounter, onError, onSigned, onSuccess, onInfo, onWarning): renders `DocumentStep` with docKey `checkout`, stepLabel "Patient check-out" [checkout-step.tsx:CheckoutStep]
## Invariants
- The overview shows Patient, MRN, Date of birth, Procedure, Endoscopist, Date of procedure as read-only `Fact`s [checkout-step.tsx:overview]
- Date of procedure is formatted in the encounter's timezone via `clinicTime(start_datetime, timezone)` as 'D MMM YYYY' [checkout-step.tsx:overview]
- `SpecForm` receives `after={form.signature}` and `dob` from the patient's date of birth [checkout-step.tsx:overview]
- `DocumentStep` is keyed `checkout` [checkout-step.tsx:CheckoutStep]
## Side Effects
None directly in this file (any network/sign behavior lives in `DocumentStep`, not read here).
## Verification
- Run: `npm test` (from frontend/)
