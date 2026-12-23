# dashboard/hooks

## Overview
Data and layout hooks/helpers for the dashboard.

## Interface
- [use-dashboard-appointments.ts:useDashboardAppointments, toDashboardAppointment, localMinutes]
- [use-dashboard-day.ts:useDashboardDay, layoutLanes, offSpans, clampSpan, inUnit, countsFor, upcomingOf, appointmentSummary, clockLabel, FULL_DAY]
- [use-work-day.ts:useWorkDay, toWorkWindows, toBlockedSpans]; [use-dashboard-threads.ts:useDashboardThreads, toMessageThread, summariseThreads, DASHBOARD_THREAD_PARAMS]
- [use-dashboard-widgets.ts:useDashboardWidgets, widgetsFor, dashboardGrid, DASHBOARD_CODES]

## Invariants
- Widget visibility derives from granted permission codes (DASHBOARD_CODES); queries accept `enabled` to skip when hidden.
- Mapping/layout functions are pure.

## Side Effects
- SDK reads (appointments, work day, chat conversations).

## Verification
- Run: `npm test`
