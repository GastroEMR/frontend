# patient-portal

## Overview
Patient-facing portal mounted under `/patient` with its own shell (top bar plus sidebar) instead of the EHR navbar. `routes.tsx` lazy-loads one page chunk per screen inside a shared layout route; `index.ts` exposes the route tree, nav constants and two shared UI pieces.

## Interface
- [index.ts:patientPortalRoutes] route elements to spread into a `ProtectedRoute portal="patient"` branch.
- [index.ts:PORTAL_NAV], [index.ts:PORTAL_ROOT_PATH], [index.ts:PortalNavItem] re-exported from `layouts/patient-portal-nav`.
- [index.ts:PortalTag], [index.ts:PortalTagTone], [index.ts:PortalPlaceholder], [index.ts:PortalPlaceholderProps] shared components.
- [routes.tsx:patientPortalRoutes] routes: `/patient` (redirect to `PORTAL_ROOT_PATH`), dashboard, profile (index, `insurance`, `cards` child tabs), appointment and `appointment/visit-summary`, health-records, forms and `forms/interview`, documents, messages, billing and `billing/pay/:uuid`.
- Subdirectories:
  - [./appointment/EGM.md](./appointment/EGM.md)
  - [./billing/EGM.md](./billing/EGM.md)
  - [./components/EGM.md](./components/EGM.md)
  - [./dashboard/EGM.md](./dashboard/EGM.md)
  - [./documents/EGM.md](./documents/EGM.md)
  - [./forms/EGM.md](./forms/EGM.md)
  - [./health-records/EGM.md](./health-records/EGM.md)
  - [./hooks/EGM.md](./hooks/EGM.md)
  - [./layouts/EGM.md](./layouts/EGM.md)
  - [./messages/EGM.md](./messages/EGM.md)
  - [./profile/EGM.md](./profile/EGM.md)

## Invariants
- All routes are children of one `PatientPortalLayout` layout route, so the shell mounts once [routes.tsx:patientPortalRoutes].
- Bare `/patient` redirects with `replace` to `PORTAL_ROOT_PATH` [routes.tsx:patientPortalRoutes].
- Profile tabs are child routes of `PatientProfilePage` (index, `insurance`, `cards`) [routes.tsx:patientPortalRoutes].
- Every `PORTAL_NAV` entry must have a route; the routes are meant to be spread into their own branch, never into the EHR `FEATURE_ROUTES` (documented in the comment on [routes.tsx:patientPortalRoutes]; enforced by a test, not by this code).

## Side Effects
- Each page/tab is code-split with `lazy()` and fetched on first visit [routes.tsx:PatientAppointmentPage].
- Navigation redirect from `/patient` [routes.tsx:patientPortalRoutes].

## Verification
- Run: `npm test` (vitest run, from frontend/)
