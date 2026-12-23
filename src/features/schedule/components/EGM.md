# schedule/components

## Overview
Schedule screens' building blocks: calendar, tables, filters, booking/cancel/reschedule/no-show dialogs, waitlist, eligibility and print sheet.

## Interface
- Barrel-exported: [appointment-details-dialog.tsx], [book-appointment-menu.tsx], [instant-appointment-dialog.tsx], [cancel-appointment-dialog.tsx], [cancel-reschedule-request-dialog.tsx], [reschedule-appointment-dialog.tsx], [schedule-appointment-modal.tsx:BookingPrefill], [status-pill.tsx], [eligibility-shield.tsx], [care-type-chip.tsx], [encounters-panel.tsx:EncounterStatusChip]
- Internal: schedule-calendar.tsx, appointment-calendar.tsx, appointments-table.tsx, filter-panel.tsx, filter-rail.tsx, slot-picker.tsx, waitlist-*.tsx, no-show-dialog.tsx, schedule-print-sheet.tsx, eligibility-panel.tsx, schedule-header.tsx, tab-filters.tsx
- [coverage-run-panel.tsx:default], [coverage-visit.tsx:default], [patient-estimate.tsx:default], [coverage-desk-line.tsx:default]: the Insurance and Estimate Agent: a day's visits, one visit to approve, the estimate as the patient reads it, and the front desk's line in Appointment Details. A design on the dummy data: approving changes this screen only.
- Children: [./check-in/EGM.md](./check-in/EGM.md), [./g-estimator/EGM.md](./g-estimator/EGM.md), [./triage/EGM.md](./triage/EGM.md)

## Invariants
- Components take data from `../hooks` and `../data`; `*-styles.ts` files hold sx only.

## Side Effects
- Dialogs trigger SDK mutations through hooks and invalidate scheduling caches.

## Verification
- Run: `npm test`
