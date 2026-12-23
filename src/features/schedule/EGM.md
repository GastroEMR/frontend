# schedule

## Overview
Scheduling feature: appointments (list/calendar), encounters, waitlist, check-in, triage, G-estimator. Its barrel is also used by other features (patient chart, billing, kiosk, settings).

## Interface
- [routes.tsx:scheduleRoutes] at `/schedule`, `/schedule/:tab`, `/schedule/check-in/:uuid`
- [index.ts] exports: scheduleRoutes, useAppointmentTypeOptions, useProviderOptions, useIndicationSearch, appointment dialogs, KioskConsentFlow/KioskExitButton/KioskThankYou, StatusPill, EligibilityShield, CareTypeChip, EncounterStatusChip, TriageDrawer, clinicTime, start-visit helpers (canReschedule, clinicVisitPath, startTarget, useStartVisit...), GEstimatePreview, CARE_TYPES
- [types.ts] AppointmentRow, AppointmentDetailRow, AppointmentCalendarRow, WaitlistRow, ScheduleTab, AppointmentFilters
- Children: [./hooks/EGM.md](./hooks/EGM.md), [./constants/EGM.md](./constants/EGM.md), [./data/EGM.md](./data/EGM.md), [./pages/EGM.md](./pages/EGM.md), [./components/EGM.md](./components/EGM.md), [./components/check-in/EGM.md](./components/check-in/EGM.md), [./components/g-estimator/EGM.md](./components/g-estimator/EGM.md), [./components/triage/EGM.md](./components/triage/EGM.md), [./validation/EGM.md](./validation/EGM.md)

## Invariants
- Other features import only from `index.ts`.
- Generated SDK is never edited.

## Side Effects
- Backend scheduling API calls, URL param updates, print dialogs.

## Verification
- Run: `npm test`
