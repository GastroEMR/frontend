# time-report-constants

## Overview
Static vocabulary for the Time Report and Time Exceptions: period presets, shift types, adjustment reasons, exception kinds, pattern count columns, the empty-cell dash and the daily overtime threshold, with small label lookup helpers.

## Interface
- [time-report-constants.ts:EMPTY_CELL] the em dash shown for empty cells.
- [time-report-constants.ts:OVERTIME_DAILY_HOURS] 8 hours per calendar day.
- [time-report-constants.ts:PERIODS] period presets; [time-report-constants.ts:Period] their value type.
- [time-report-constants.ts:isPeriod] type guard for a URL param.
- [time-report-constants.ts:DEFAULT_PERIOD] `last_30`.
- [time-report-constants.ts:SHIFT_TYPES], [time-report-constants.ts:SHIFT_TYPE_TONE], [time-report-constants.ts:shiftTypeLabel] shift type options, chip tones, label lookup ('' when unknown).
- [time-report-constants.ts:ADJUSTMENT_REASONS], [time-report-constants.ts:reasonLabel] reasons for a hand-written entry and label lookup.
- [time-report-constants.ts:EXCEPTION_KINDS], [time-report-constants.ts:exceptionKind] exception kinds with label and tone, and lookup.
- [time-report-constants.ts:PATTERN_COUNTS] the three pattern count columns.

## Invariants
- `Period` is derived from `PERIODS`, and `isPeriod` checks against the same list [time-report-constants.ts:isPeriod].
- Shift type, reason and exception kind values are typed to the generated SDK enums [time-report-constants.ts:SHIFT_TYPES], [time-report-constants.ts:ADJUSTMENT_REASONS], [time-report-constants.ts:EXCEPTION_KINDS].
- Label helpers return '' (reasons, shift types) or undefined (exception kinds) for unknown values rather than throwing [time-report-constants.ts:reasonLabel].

## Side Effects
None

## Verification
`npm test` from `frontend/`.
