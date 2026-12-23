# profile

## Overview
The `/profile` page for the signed-in account (provider or staff).

## Interface
- `profileRoutes`: `/profile` [index.ts, routes.tsx].
- `EXPIRY_WARNING_DAYS` (90), `todayIso`, `expiryStatus(endDate, today?)`, `ExpiryStatus` [date-status.ts].

## Invariants
- No id in the route; page shows the bearer's own record [routes.tsx].
- `expiryStatus` returns null for empty/malformed dates or those beyond 90 days; compares calendar dates, not instants [date-status.ts:expiryStatus].

## Side Effects
- None at this level; see components and pages.

## Subdirectories
- [components](./components/EGM.md), [pages](./pages/EGM.md)

## Verification
- Run: `npm test`
