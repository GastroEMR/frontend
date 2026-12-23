# schedule/pages

## Overview
Route-level screens for the schedule feature.

## Interface
- [schedule-page.tsx:SchedulePage] - appointments/encounters/waitlist tabs
- [check-in-page.tsx:CheckInPage] - staff check-in for one appointment (`/schedule/check-in/:uuid`)

## Invariants
- Default exports, mounted only via `../routes.tsx`.

## Side Effects
- Reads/writes URL params; triggers SDK queries and mutations through hooks.

## Verification
- Run: `npm test`
