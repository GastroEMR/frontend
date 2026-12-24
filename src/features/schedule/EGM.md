# schedule

## Overview
Scheduling feature: appointments (list/calendar), encounters, waitlist, check-in, triage, G-estimator. Its barrel is also used by other features (patient chart, billing, kiosk, settings).

## Interface
- [routes.tsx:scheduleRoutes] at `/schedule`, `/schedule/:tab`, `/schedule/check-in/:uuid`; [routes.tsx:schedulePublicRoutes] at `/self-check-in` and `/pick-a-time?order=`, outside sign-in and only when `HAS_SELF_CHECK_IN` / `HAS_PROCEDURE_ORDERS` (two agents' designs, dummy data)
- [hooks/use-procedure-orders.ts] `useProcedureOrders`, `proposeTimes`, `orderStatus`; [data/procedure-orders-data.ts] `SAMPLE_ORDERS`, `OPENINGS`
- [hooks/use-self-check-in.ts] `useSelfCheckIn`, `statusOf`, `findVisit`, `MAX_TRIES`; [data/self-check-in-data.ts] `SAMPLE_CHECK_INS`, the visits of today's dummy schedule
- [index.ts] exports: scheduleRoutes, useAppointmentTypeOptions, useProviderOptions, useIndicationSearch, appointment dialogs, KioskConsentFlow/KioskExitButton/KioskThankYou, StatusPill, EligibilityShield, CareTypeChip, EncounterStatusChip, TriageDrawer, clinicTime, start-visit helpers (canReschedule, clinicVisitPath, startTarget, useStartVisit...), GEstimatePreview, CARE_TYPES
- [types.ts] AppointmentRow, AppointmentDetailRow, AppointmentCalendarRow, WaitlistRow, ScheduleTab, AppointmentFilters
- Children: [./hooks/EGM.md](./hooks/EGM.md), [./constants/EGM.md](./constants/EGM.md), [./data/EGM.md](./data/EGM.md), [./pages/EGM.md](./pages/EGM.md), [./components/EGM.md](./components/EGM.md), [./components/check-in/EGM.md](./components/check-in/EGM.md), [./components/g-estimator/EGM.md](./components/g-estimator/EGM.md), [./components/triage/EGM.md](./components/triage/EGM.md), [./validation/EGM.md](./validation/EGM.md)

## Invariants
- Other features import only from `index.ts`.
- Generated SDK is never edited.
- Self check-in gives one answer to every failed match, and never replaces insurance without staff [hooks/use-self-check-in.ts:findVisit, statusOf].
- No procedure time is offered before both checks are clear, and only offered times can be booked [hooks/use-procedure-orders.ts:orderStatus, timesOf].

## Side Effects
- Backend scheduling API calls, URL param updates, print dialogs.

## Verification
- Run: `npm test`
