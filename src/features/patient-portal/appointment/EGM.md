# appointment

## Overview
The patient portal's Appointment section: upcoming visit cards with cancel and reschedule-request flows, a filtered past-visit table, and a printable visit summary built from the signed note. Outside code imports only the barrel.

## Interface
- [index.ts:useUpcomingAppointments] Re-export of the hook that feeds the dashboard's upcoming card.
- Subdirectory `components`: [./components/EGM.md](./components/EGM.md)
- Subdirectory `hooks`: [./hooks/EGM.md](./hooks/EGM.md)
- Subdirectory `pages`: [./pages/EGM.md](./pages/EGM.md)
- Subdirectory `utils`: [./utils/EGM.md](./utils/EGM.md)

## Invariants
- The barrel exposes only `useUpcomingAppointments` [index.ts:useUpcomingAppointments].

## Side Effects
- None directly; network, navigation and print effects live in the subdirectories.

## Verification
- Run: `npm test` (from frontend/)
