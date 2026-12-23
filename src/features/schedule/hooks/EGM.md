# schedule/hooks

## Overview
React hooks for the schedule feature: visit start rules, check-in, triage, waitlist, G-estimator, eligibility and the schedule page state.

## Interface
- [use-start-encounter.ts:startTarget, startLabel, startPermission, startBlocker, canReschedule, cancelBlocker, noShowBlocker, clinicVisitPath, isClosedAppointment, hasProcedureEncounter, START_LABEL, useStartVisit]
- [use-waitlist.ts:useWaitlist, useWaitlistMatches, waitlistPrefill, byPriorityThenWait, isExpired]
- [use-schedule-page.ts:useSchedulePage, DEFAULT_ROWS_PER_PAGE]; [use-encounters-table.ts:useEncountersTable]; [use-schedule-print-rows.ts:useSchedulePrintRows]
- [use-coverage-run.ts:useCoverageRun]: the Insurance and Estimate Agent design: amount, lock and status per visit, held in memory. Off (`HAS_COVERAGE_RUN`) unless `VITE_USE_DUMMY_DATA` is 'true'.
- [use-check-in.ts:useCheckIn]; [use-triage.ts:useTriage]; [use-g-estimator.ts:useGEstimator, useCodeSearch]
- [use-appointment-eligibility.ts:useRunEligibility, useLatestEligibility]; [use-is-provider.ts:useIsProvider]

## Invariants
- Start/cancel/no-show eligibility is decided by the pure helpers in use-start-encounter.ts; UI must call them rather than re-derive status rules.
- Mutations are expected to refresh scheduling queries via `../data/scheduling-cache.ts`.

## Side Effects
- Network calls through the generated SDK (`src/sdk`); navigation on start-visit.

## Verification
- Run: `npm test`
