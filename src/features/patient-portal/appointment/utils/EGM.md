# utils

## Overview
Pure helpers for the Appointment section. `appointment-format.ts` turns visit times and cancellation-policy numbers into patient-facing wording; `visit-summary.ts` sorts a signed visit note's answered fields into the patient-facing summary cards.

## Interface
- [appointment-format.ts:nearnessLabel] "Today" / "Tomorrow" / "Upcoming" by calendar-day difference.
- [appointment-format.ts:cancellationFeeLabel] Fee as "$50" or "100% of the visit fee".
- [appointment-format.ts:cancellationFeeShort] Fee as "$50" or "100%".
- [appointment-format.ts:noticeWindowLabel] Window as adjective ("24-hour", "2-day").
- [appointment-format.ts:noticeWindowDuration] Window as duration ("24 hours", "1 day").
- [appointment-format.ts:hoursUntil] Whole hours until a start time.
- [visit-summary.ts:BandCell] Label/value fact with optional note and full-width flag.
- [visit-summary.ts:SummaryBlock] Union of band, prose, list and table blocks.
- [visit-summary.ts:SummaryCard] One titled summary section with its blocks.
- [visit-summary.ts:VISIT_DETAIL_SOURCES] Catalog keys (referring physicians, nurses, staff) shown in Visit Details instead of a card.
- [visit-summary.ts:buildVisitSummary] Builds the ordered cards from a note template, its values and signed-report recommendations.
- [visit-summary.ts:isWideBand] True when any band cell is long, has a note or contains a newline.

## Invariants
- A past or same-day visit reads "Today"; only a day difference of exactly 1 reads "Tomorrow" [appointment-format.ts:nearnessLabel].
- Hours until a visit never go below zero [appointment-format.ts:hoursUntil].
- Any window unit other than "day" is treated as hours [appointment-format.ts:noticeWindowLabel], [appointment-format.ts:noticeWindowDuration].
- "1 day" / "1 hour" is singular, all other counts plural [appointment-format.ts:noticeWindowDuration].
- Cards come out in the fixed CARD_TITLES order and a card with no blocks is omitted [visit-summary.ts:buildVisitSummary].
- Identity/header fields (service date, patient name, MRN, gender, DOB, providers) and VISIT_DETAIL_SOURCES fields never produce cards [visit-summary.ts:buildVisitSummary].
- Blank text, undefined values and fully empty table rows are skipped; unmapped catalog keys land in the "More from your visit" card [visit-summary.ts:buildVisitSummary].
- Vitals readings equal to "—" or empty are dropped from a single-reading band [visit-summary.ts:buildVisitSummary].
- Adjacent prose blocks and adjacent list blocks are merged [visit-summary.ts:buildVisitSummary].
- Recommendation sections with no lines are skipped [visit-summary.ts:buildVisitSummary].
- Band is wide when a value exceeds 32 characters [visit-summary.ts:isWideBand].

## Side Effects
- None

## Verification
- Run: `npm test` (from frontend/)
