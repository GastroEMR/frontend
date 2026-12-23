# hooks

## Overview
TanStack Query hooks (Orval SDK) for the patient's appointments: the upcoming and filtered, paged past lists, the filter option lists, and the reschedule-request and cancel mutations.

## Interface
- [use-portal-appointments.ts:PastFilters] Past list filter shape (search, statuses, providers, appointmentTypes, dateFrom, dateTo).
- [use-portal-appointments.ts:NO_PAST_FILTERS] Empty filter set.
- [use-portal-appointments.ts:PastPanelFilters] PastFilters without search, as edited in the Filters popover.
- [use-portal-appointments.ts:pastFilterCount] Badge count; a date range counts once.
- [use-portal-appointments.ts:usePastFilterOptions] Provider and appointment-type choices from the filter-options endpoint.
- [use-portal-appointments.ts:usePortalAppointments] Upcoming list plus paged, server-filtered past list with page state.
- [use-portal-appointments.ts:useUpcomingAppointments] Next few upcoming visits and total count (dashboard card).
- [use-portal-appointments.ts:useRequestReschedule] `request(appointmentUuid, values)` mutation with `isPending`.
- [use-portal-appointments.ts:useCancelAppointment] `cancel(uuid, reason, acceptFee)` mutation; resolves with the cancellation invoice id or null.

## Invariants
- Upcoming is a single page of 50 [use-portal-appointments.ts:usePortalAppointments].
- Past page resets to the first page when the active patient, any filter or the page size changes [use-portal-appointments.ts:usePortalAppointments].
- Empty filter values are omitted from the request; `tz` is sent only when a date bound is set [use-portal-appointments.ts:usePortalAppointments].
- No `ordering` param is sent; ordering is the server's [use-portal-appointments.ts:usePortalAppointments].
- Page changes keep previous data while loading [use-portal-appointments.ts:usePortalAppointments].
- The mutation promises resolve only after the appointment lists have been invalidated [use-portal-appointments.ts:useRequestReschedule], [use-portal-appointments.ts:useCancelAppointment].

## Side Effects
- GET upcoming/past appointment lists [use-portal-appointments.ts:usePortalAppointments], [use-portal-appointments.ts:useUpcomingAppointments].
- GET filter options [use-portal-appointments.ts:usePastFilterOptions].
- POST reschedule-request [use-portal-appointments.ts:useRequestReschedule]; POST cancel [use-portal-appointments.ts:useCancelAppointment].
- Invalidates the appointments list query key after each mutation [use-portal-appointments.ts:useRequestReschedule], [use-portal-appointments.ts:useCancelAppointment].

## Verification
- Run: `npm test` (from frontend/)
