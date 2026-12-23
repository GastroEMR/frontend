# schedule/constants

## Overview
Static option lists, labels and small pure helpers for scheduling UI.

## Interface
- [care-types.ts:CARE_TYPES]; [check-in.ts:CHECKIN_SECTIONS, SIGNABLE_DOCUMENTS, ARRIVAL_MODES, DISCHARGE_ARRANGEMENTS, DRIVER_REQUIRED, YES_NO, DIRECTIVE_OUTCOMES, labelOf]
- [eligibility.ts:ELIGIBILITY_TONE, ELIGIBILITY_SHIELD]; [filter-options.ts:emptyFilters, MODE_OPTIONS, CARE_TYPE_OPTIONS, PRIORITY_OPTIONS, countPicked, FILTER_PANEL_WIDTH]
- [g-estimator.ts:ELIGIBILITY_SERVICES, NETWORK_OPTIONS, PLACE_OF_SERVICE_OPTIONS, PROVIDER_ROLE_OPTIONS, COVERAGE_OPTIONS, RATE_STATUS_LABEL, ESTIMATE_ISSUE_TEXT]
- [coverage-run.ts:COVERAGE_BADGE]: the insurance agent's status pills.
- [messages.ts:MSG]; [reschedule-reasons.ts:RESCHEDULE_REASONS, OTHER_REASON]
- [triage.ts:TRIAGE_VITALS_FIELDS, painBand, emptyTriageDraft, emptyTriageVitals, takenVitals, toVitalBody, fromVitalRow, TRIAGE_DOSES, TRIAGE_FREQUENCIES]

## Invariants
- Module-level constants only; no component state. SIGNABLE_DOCUMENTS is the subset of check-in sections that are signed.

## Side Effects
- None

## Verification
- Run: `npm test`
