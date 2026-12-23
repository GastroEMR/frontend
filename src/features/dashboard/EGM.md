# dashboard

## Overview
Landing dashboard with schedule, messages and quick actions.

## Interface
- [routes.tsx:dashboardRoutes] (`/dashboard`); [index.ts] exports dashboardRoutes
- [types.ts] DashboardAppointment, WorkWindow, BlockedSpan, MessageThread, QuickAction, StatusTone, DashboardBusinessUnit
- Children: [./hooks/EGM.md](./hooks/EGM.md), [./constants/EGM.md](./constants/EGM.md), [./pages/EGM.md](./pages/EGM.md), [./components/EGM.md](./components/EGM.md), [./components/schedule-card/EGM.md](./components/schedule-card/EGM.md)

## Invariants
- Routes render behind ProtectedRoute inside AppLayout [routes.tsx].

## Side Effects
- Appointment, work day and chat API reads.

## Verification
- Run: `npm test`
