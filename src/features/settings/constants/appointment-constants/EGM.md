# appointment-constants

## Overview

Fixed vocabularies for Settings > Appointment: the tab ids and labels (which double as URL segments), duration and title limits, availability-preference tabs, weekday order, whole-day block times, and cancellation-policy limits. Also holds two small pure helpers for availability text.

## Interface

- `APPOINTMENT_TAB_IDS`, `APPOINTMENT_TABS`, `APPOINTMENT_TAB_ID_DEFAULT` - appointment tab ids, strip contents and default [appointment-constants.ts:APPOINTMENT_TAB_IDS]
- `AVAILABILITY_ROWS_PER_PAGE`, `DURATION_UNIT_OPTIONS`, `MAX_DURATION_MINUTES`, `MIN_DURATION_MINUTES`, `APPOINTMENT_TITLE_MAX_LENGTH` - list and form limits [appointment-constants.ts:MAX_DURATION_MINUTES]
- `AVAILABILITY_PREFERENCE_TAB_IDS`, `AVAILABILITY_PREFERENCE_TABS`, `AVAILABILITY_PREFERENCE_TAB_DEFAULT`, type `AvailabilityPreferenceTabId` [availability-constants.ts:AVAILABILITY_PREFERENCE_TABS]
- `WEEKDAYS` - Monday-first week with `label` and `shortLabel` [availability-constants.ts:WEEKDAYS]
- `summariseWorkingDays(days)` - collapsed-range summary such as "Mon, Tue · 3 blocks" [availability-constants.ts:summariseWorkingDays]
- `describeDateOverride(ranges, date)` - sentence saying whether a date-specific entry replaces weekly hours or adds hours [availability-constants.ts:describeDateOverride]
- `WHOLE_DAY_START`, `WHOLE_DAY_END`, `BLOCK_DAY_TITLE_MAX_LENGTH` [availability-constants.ts:WHOLE_DAY_START]
- `STATUS_NAME_MAX_LENGTH`, `ORIGINAL_STATUS_LABEL`, `CANCELLATION_WINDOW_UNIT_OPTIONS`, `MAX_CANCELLATION_WINDOW_HOURS`, `MAX_CANCELLATION_FEE_AMOUNT` [appointment-status-constants.ts:ORIGINAL_STATUS_LABEL]

## Invariants

- Appointment tab ids are `availability`, `types`, `status`, `cancellation-policy`; the default is `availability` [appointment-constants.ts:APPOINTMENT_TAB_IDS] [appointment-constants.ts:APPOINTMENT_TAB_ID_DEFAULT]
- Availability preference tabs are `day-slots` and `block-days`; the default is `day-slots` [availability-constants.ts:AVAILABILITY_PREFERENCE_TAB_IDS] [availability-constants.ts:AVAILABILITY_PREFERENCE_TAB_DEFAULT]
- Appointment duration is 5 to 480 minutes; title max is 80 characters; the availability list opens at 10 rows [appointment-constants.ts:MIN_DURATION_MINUTES] [appointment-constants.ts:MAX_DURATION_MINUTES] [appointment-constants.ts:APPOINTMENT_TITLE_MAX_LENGTH] [appointment-constants.ts:AVAILABILITY_ROWS_PER_PAGE]
- Duration units are `minute` and `hour`; cancellation window units are `hour` and `day` [appointment-constants.ts:DURATION_UNIT_OPTIONS] [appointment-status-constants.ts:CANCELLATION_WINDOW_UNIT_OPTIONS]
- Status name max is 60; cancellation window max is 336 hours; flat cancellation fee max is 10000 [appointment-status-constants.ts:STATUS_NAME_MAX_LENGTH] [appointment-status-constants.ts:MAX_CANCELLATION_WINDOW_HOURS] [appointment-status-constants.ts:MAX_CANCELLATION_FEE_AMOUNT]
- `ORIGINAL_STATUS_LABEL` maps all 11 system codes (scheduled through reschedule_req) to seeded names such as `in_progress` to "In Encounter" [appointment-status-constants.ts:ORIGINAL_STATUS_LABEL]
- `WEEKDAYS` runs monday to sunday [availability-constants.ts:WEEKDAYS]
- Whole-day block runs `00:00` to `23:59`; block-day title max is 80 [availability-constants.ts:WHOLE_DAY_START] [availability-constants.ts:WHOLE_DAY_END] [availability-constants.ts:BLOCK_DAY_TITLE_MAX_LENGTH]
- `summariseWorkingDays` returns "No days set" when no day is enabled and pluralises "block"/"blocks" on the slot count [availability-constants.ts:summariseWorkingDays]
- `describeDateOverride` converts dayjs Sunday-first `day()` to the Monday-first index via `(day + 6) % 7` [availability-constants.ts:describeDateOverride]
- Source note: the doc comment opened at the "Where a provider can be booked." line is never closed on its own, so it swallows the next JSDoc line; `WHOLE_DAY_START` still exports [availability-constants.ts:WHOLE_DAY_START]

## Side Effects

None. All exports are static values or pure functions [appointment-constants.ts:APPOINTMENT_TABS] [availability-constants.ts:summariseWorkingDays]

## Files

| File | Role |
|---|---|
| appointment-constants.ts | Tab ids/labels/default, duration limits, units, title length |
| appointment-status-constants.ts | Status name limit, original labels, cancellation window/fee limits |
| availability-constants.ts | Preference tabs, weekdays, working-day and override text helpers, whole-day times |

## Verification

Run `npm test` from `frontend/`.
