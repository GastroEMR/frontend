# hooks

## Overview
Wrappers over the generated patient-portal SDK hooks for the Profile screen: three reads (profile, insurances, cards), a debounced payer search, and mutations for profile, insurance, card, password and Stripe card setup. Writes share one helper that invalidates the profile reads and converts errors to messages.

## Interface
- [use-patient-profile.ts:usePatientProfile] Returns `{ profile, isLoading, isError }`; profile is the data only when status is 200.
- [use-patient-profile.ts:usePatientInsurances] Returns `{ insurances, isLoading, isError }`; insurances defaults to `[]`.
- [use-patient-profile.ts:usePatientCards] Returns `{ cards, isLoading, isError }`; cards defaults to `[]`.
- [use-patient-profile.ts:usePayerOptions] Takes (search, payerType); returns `{ options, loading }` from the portal payers endpoint, search debounced.
- [use-patient-profile.ts:useUpdateProfile] Profile partial-update mutation.
- [use-patient-profile.ts:useAddInsurance] Create-insurance mutation.
- [use-patient-profile.ts:useEditInsurance] Partial-update insurance mutation (also used for "Set as primary").
- [use-patient-profile.ts:useRemoveInsurance] Delete-insurance mutation.
- [use-patient-profile.ts:useEditCard] Partial-update card mutation.
- [use-patient-profile.ts:useRemoveCard] Delete-card mutation.
- [use-patient-profile.ts:useChangePassword] Auth password-change mutation.
- [use-patient-profile.ts:useStripeCard] Returns `{ startSetup, save }` for Stripe card setup and saving.

All mutation hooks take `(onDone, onFail)`.

## Invariants
- Reads expose data only on HTTP status 200, otherwise the fallback (undefined or `[]`). [use-patient-profile.ts:usePatientProfile] [use-patient-profile.ts:usePatientInsurances] [use-patient-profile.ts:usePatientCards]
- Blank search and payer type are sent as undefined, and the search term is debounced. [use-patient-profile.ts:usePayerOptions]
- Every write's success invalidates the profile, insurance-list and card-list query keys before calling `onDone`. [use-patient-profile.ts:usePortalMutation]
- Every write's failure calls `onFail(message, error)` with `getApiErrorMessage(error, fallback)`. [use-patient-profile.ts:usePortalMutation]
- `useStripeCard.save` invalidates only the card list. [use-patient-profile.ts:useStripeCard]

## Side Effects
- GET queries for profile, insurances, cards and payers. [use-patient-profile.ts:usePatientProfile] [use-patient-profile.ts:usePatientInsurances] [use-patient-profile.ts:usePatientCards] [use-patient-profile.ts:usePayerOptions]
- Mutating requests: profile PATCH, insurance create/PATCH/delete, card PATCH/delete, password change, Stripe setup and save. [use-patient-profile.ts:usePortalMutation] [use-patient-profile.ts:useStripeCard]
- Query invalidation after each write. [use-patient-profile.ts:usePortalMutation] [use-patient-profile.ts:useStripeCard]

## Verification
- Run `npm test` from frontend/.
