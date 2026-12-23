# schedule/data

## Overview
Data layer: URL/query param mapping, option and slot queries, cache invalidation and pure scheduling rules.

## Interface
- [schedule-view-params.ts:parseScheduleView, scheduleViewToParams, parseScheduleFilters, scheduleFiltersToParams]
- [appointment-query-params.ts:buildListParams, buildCalendarParams, rangeFor, periodLabel, printPeriodTitle]
- [use-schedule-options.ts:useProviderOptions, useLocationOptions, useAppointmentTypeOptions, useStatusOptions, usePatientSearch, useIndicationSearch]
- [use-slots.ts:useSlots, LIVE_SLOTS]; [use-window-slots.ts:useWindowSlots]; [slot-availability.ts:unavailableDayMessage]
- [coverage-run-data.ts:SAMPLE_COVERAGE]: the sample visits behind the Insurance and Estimate Agent design, dummy data only.
- [scheduling-cache.ts:invalidateScheduling]; [clinic-time.ts:clinicTime]; [cancellation-fee.ts:cancellationFeeDue, noticeWindowText]
- [waitlist-time.ts:windowToApi, windowFromApi, pickedSlot]; [consent-blocks.ts:consentBlocks]
- [check-in-progress.ts:missingAnswers, sectionDone, outstandingSections, directivesAnswered, arrivalAnswered, needsDriver, withdrawnDirectives]; [check-in-record.ts:checkInSummary, signedAtLabel]

## Invariants
- Schedule view state lives in URL search params (date, view, calendar, q).
- LIVE_SLOTS forces staleTime 0 so slot availability is never served stale.
- clinicTime currently ignores its timezone arg [clinic-time.ts:clinicTime].

## Side Effects
- SDK queries; invalidateScheduling invalidates React Query caches.

## Verification
- Run: `npm test`
