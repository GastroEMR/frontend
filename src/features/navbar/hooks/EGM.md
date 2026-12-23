# navbar/hooks

## Overview
Time-clock data hook for the navbar clock popover.

## Interface
- `useTimeClock()` returns `{shifts, openShift, openBreak, status, isLoading, isPending, clockIn(notes), clockOut, startBreak, endBreak, saveNotes(uuid, notes), snackbar}` [use-time-clock.ts].
- `fromApi(row)` API shift to `Shift` [use-time-clock.ts].

## Invariants
- "Today" is the browser's local midnight sent as `since` [use-time-clock.ts:useTimeClock].
- Status: no open shift is `out`; open shift with open break is `on-break`; else `in` [use-time-clock.ts].
- Every punch invalidates the shifts list rather than patching [use-time-clock.ts:mutation].

## Side Effects
- Network: timeclock shifts list, clock-in/out, break-start/end, partial update [use-time-clock.ts].
- Error toasts via `useSnackbar` + `describeApiError` [use-time-clock.ts].

## Verification
- Run: `npm test`
