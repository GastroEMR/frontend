# reports

## Overview
The Reports feature: a single `/reports/:report` screen with a permission-filtered catalogue rail and the chosen report on the right, covering practice reports (billing, scheduling, quality, CAHPS, General counts) and the Time Report / Time Exceptions timesheet screens. `index.ts` exports the route elements; `routes.tsx` lazy-loads the page and redirects `/reports` to the default report.

## Interface
Children: [components/EGM.md], [constants/EGM.md], [hooks/EGM.md], [pages/EGM.md]
- [index.ts:reportsRoutes] re-export of the routes for the app router.
- [routes.tsx:reportsRoutes] array of `<Route>` elements: `/reports` redirect and `/reports/:report`.

## Invariants
- `/reports` always redirects (replace) to `/reports/${DEFAULT_REPORT}` [routes.tsx:reportsRoutes].
- `ReportsPage` is a lazy chunk loaded on first visit [routes.tsx:ReportsPage].

## Side Effects
- Navigation: redirect from `/reports` [routes.tsx:reportsRoutes].
- Lazy import of the page module on first visit [routes.tsx:ReportsPage].

## Verification
`npm test` from `frontend/`.
