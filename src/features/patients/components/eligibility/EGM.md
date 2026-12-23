# Eligibility Components

## Overview

Insurance eligibility UI for the patient chart. `PolicyEligibilityActions` renders the Check Eligibility and View Report buttons for a saved policy. `EligibilityResultDialog` renders the full report. `EligibilityHistory` lists past checks. `eligibility-benefits.ts` holds the pure helpers that turn a 271 response into table rows. `eligibility-styles.ts` holds the shared sx objects. [policy-eligibility-actions.tsx:PolicyEligibilityActions] [eligibility-result-dialog.tsx:EligibilityResultDialog] [eligibility-history.tsx:EligibilityHistory] [eligibility-benefits.ts:groupBenefits] [eligibility-styles.ts:reportSx]

## Interface

| symbol | purpose | [file:symbol] |
|---|---|---|
| `PolicyEligibilityActions` (default) | Check Eligibility and View Report buttons for one policy. Hosts the report dialog and snackbar | [policy-eligibility-actions.tsx:PolicyEligibilityActions] |
| `EligibilityResultDialog` (default) | Dialog showing the Eligibility Report. Skeleton while `check` is null | [eligibility-result-dialog.tsx:EligibilityResultDialog] |
| `EligibilityStatusChip` | Status chip. Tones: active=positive, inactive=negative, no_coverage=neutral, error=warning | [eligibility-result-dialog.tsx:EligibilityStatusChip] |
| `EligibilityStatusLine` | Chip, "Checked" time, an on-file note, and the error message when status is `error` | [eligibility-result-dialog.tsx:EligibilityStatusLine] |
| `Result` (internal) | Report body. Holds the network and level filters, and renders the Patient, Insured, Carrier, Coverage, Summary and Plan Details sections | [eligibility-result-dialog.tsx:Result] |
| `EligibilityHistory` (default) | Paginated table of a policy's checks. A row click opens the dialog | [eligibility-history.tsx:EligibilityHistory] |
| `groupBenefits` | Sorts and filters benefits into copay, coinsurance, deductible, oop and other rows | [eligibility-benefits.ts:groupBenefits] |
| `eligibilityErrorMessage` | Error to message. Payer timeout (code `PAYER_TIMEOUT` or HTTP 504) gets a fixed sentence, otherwise `describeApiError` | [eligibility-benefits.ts:eligibilityErrorMessage] |
| `codeLabel` | `PRIMARY` to `Primary`. Blank stays blank | [eligibility-benefits.ts:codeLabel] |
| `moneyOrNA` | Decimal string to money, `N/A` when null, undefined or empty | [eligibility-benefits.ts:moneyOrNA] |
| `BenefitGroup` / `BenefitNetwork` / `BenefitLevel` / `BenefitRow` | Types for the benefit tables | [eligibility-benefits.ts:BenefitRow] |
| sx constants (`reportSx`, `sectionSx`, `factGridSx`, `tileSx` and others) | Shared styles. `summaryGridSx` is exported but not imported by the other files here | [eligibility-styles.ts:reportSx] |

## Invariants

- Benefit kind codes map B=copay, A=coinsurance, C=deductible, G=oop. Any other kind goes to `other`. [eligibility-benefits.ts:GROUP_OF]
- Network filter `in` matches Y, W or empty. `out` matches N, W or empty. The level filter matches the level or empty. [eligibility-benefits.ts:groupBenefits]
- Rows sort by `service_label`, then `period`. [eligibility-benefits.ts:groupBenefits]
- An out-of-pocket amount of 99999 or more shows "No limit" and has `amount` null. Coinsurance uses `percent`, other groups use `amount`. [eligibility-benefits.ts:valueOf] [eligibility-benefits.ts:amountOf]
- The dialog filters default to In-Network and Individual. `Result` is keyed by `check.uuid`, so state resets per check. [eligibility-result-dialog.tsx:Result] [eligibility-result-dialog.tsx:EligibilityResultDialog]
- The report shows the plan period if present, else the effective dates. Group Number and Date of Birth show a warning when the payer value differs. [eligibility-result-dialog.tsx:Result] [eligibility-result-dialog.tsx:Fact]
- The Plan Details tables show only four groups (copay, coinsurance, deductible, oop). The `other` group is computed but not rendered. If there are no benefits, an empty state appears whose text depends on `source === 'on_file'`. [eligibility-result-dialog.tsx:TABLES] [eligibility-result-dialog.tsx:Result]
- Check buttons need `schedule.run_eligibility_check` or `patients.check_eligibility`. View buttons also accept `billing.generate_claim`. Check is disabled when `locked` or there is no `insuranceUuid`. View is disabled when there is no latest report. [policy-eligibility-actions.tsx:CHECK_CODES] [policy-eligibility-actions.tsx:VIEW_CODES] [policy-eligibility-actions.tsx:PolicyEligibilityActions]
- The dialog is open while a check is pending or a report is set. A pending check shows skeletons because `check` is null. [policy-eligibility-actions.tsx:PolicyEligibilityActions]
- The history shows `LookupDeniedHint` on 403 (`isForbidden`) instead of the table. [eligibility-history.tsx:EligibilityHistory]

## Side Effects

- `PolicyEligibilityActions`: calls the check mutation (`useEligibilityCheck`) with `{patient, insurance}`. Reads the latest report through `useLatestPolicyEligibility`. Shows an error snackbar on failure. [policy-eligibility-actions.tsx:PolicyEligibilityActions]
- `EligibilityHistory`: fetches history through `useEligibilityHistory` with `useChartPage` paging. [eligibility-history.tsx:EligibilityHistory]
- `eligibility-benefits.ts` and `eligibility-styles.ts` are pure, with no side effects. [eligibility-benefits.ts:groupBenefits] [eligibility-styles.ts:reportSx]

## Verification

Run `npm test` from `frontend/`. `eligibility-benefits.test.ts` covers `eligibility-benefits.ts`. It was not read for this doc. The `.tsx` components have no tests.
